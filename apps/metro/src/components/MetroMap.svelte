<script lang="ts">
  import { model, stationName } from '../lib/model'
  import type { Route } from '../lib/route'
  import type { Run, Station, Stop } from '../lib/types'

  interface Props {
    selected: string | null
    /** Route endpoints, marked on the map even before a route exists. */
    endpoints: string[]
    route: Route | null
    activeLine: string | null
    /** Screen area covered by panels; the map is fitted into the rest. */
    padding: { top: number; right: number; bottom: number; left: number }
    onselect: (id: string | null) => void
  }
  let { selected, endpoints, route, activeLine, padding, onselect }: Props = $props()

  const B = model.bounds
  const STOP_R = 5.6

  // Explicit layers take precedence; planned track is underneath open track within each layer.
  const runs: Run[] = [...model.runs].sort((a, b) =>
    (model.lines.get(a.line)!.layer ?? 0) - (model.lines.get(b.line)!.layer ?? 0) ||
    Number(b.style.planned) - Number(a.style.planned),
  )
  const runWidth = (run: Run) =>
    run.style.thin ? 3.5 : model.lines.get(run.line)!.width + (run.style.double ? 2 : 0)
  // Premix planned strokes so overlapping track and markers keep the same shade.
  const lineColor = (line: string, planned = false) =>
    planned ? `color-mix(in srgb, var(--line-${line}) 60%, var(--bg))` : `var(--line-${line})`
  const hatched = (line: string) => model.lines.get(line)!.kind === 'express'
  const haloed = (line: string) => !!model.lines.get(line)!.halo

  let host: HTMLDivElement
  let w = $state(0)
  let h = $state(0)
  let k = $state(1)
  let tx = $state(0)
  let ty = $state(0)
  let smooth = $state(false)
  let dragging = $state(false)
  /** Once the user has moved the map, resizing no longer re-fits it. */
  let touched = false

  function fitted() {
    const pw = Math.max(80, w - padding.left - padding.right)
    const ph = Math.max(80, h - padding.top - padding.bottom)
    const scale = Math.min(pw / B.w, ph / B.h)
    return {
      k: scale,
      tx: padding.left + (pw - B.w * scale) / 2 - B.x * scale,
      ty: padding.top + (ph - B.h * scale) / 2 - B.y * scale,
    }
  }

  function clamp() {
    const fit = fitted().k
    k = Math.min(Math.max(k, fit * 0.7), Math.max(6, fit * 8))
    const margin = 90
    tx = Math.min(w - margin - B.x * k, Math.max(margin - (B.x + B.w) * k, tx))
    ty = Math.min(h - margin - B.y * k, Math.max(margin - (B.y + B.h) * k, ty))
  }

  function zoomAt(px: number, py: number, factor: number) {
    const before = k
    const fit = fitted().k
    k = Math.min(Math.max(k * factor, fit * 0.7), Math.max(6, fit * 8))
    tx = px - (px - tx) * (k / before)
    ty = py - (py - ty) * (k / before)
    clamp()
  }

  export function reset() {
    smooth = true
    touched = false
    ;({ k, tx, ty } = fitted())
  }

  export function zoom(factor: number) {
    smooth = true
    touched = true
    zoomAt(padding.left + (w - padding.left - padding.right) / 2, padding.top + (h - padding.top - padding.bottom) / 2, factor)
  }

  export function focusStation(id: string) {
    const station = model.stations.get(id)
    if (!station) return
    const x = station.stops.reduce((sum, s) => sum + s.x, 0) / station.stops.length
    const y = station.stops.reduce((sum, s) => sum + s.y, 0) / station.stops.length
    smooth = true
    touched = true
    // At full-network scale a 10-unit label can be less than 2px on a phone.
    k = Math.max(k, 1.2, Math.min(fitted().k * 2.4, 3))
    tx = padding.left + (w - padding.left - padding.right) / 2 - x * k
    ty = padding.top + (h - padding.top - padding.bottom) / 2 - y * k
    clamp()
  }

  $effect(() => {
    const observer = new ResizeObserver(([entry]) => {
      w = entry.contentRect.width
      h = entry.contentRect.height
    })
    observer.observe(host)
    return () => observer.disconnect()
  })

  let lastSize = ''
  let lastBottom = 0
  $effect(() => {
    // Re-fit when the viewport or the panel layout changes.
    void [padding.top, padding.right, padding.bottom, padding.left]
    if (!w || !h) return
    const resized = lastSize !== `${w}x${h}`
    lastSize = `${w}x${h}`
    const sheetChange = padding.bottom - lastBottom
    lastBottom = padding.bottom
    if (touched) {
      // Keep the same point centred when a long itinerary opens below the map.
      if (!resized && sheetChange) ty -= sheetChange / 2
      clamp()
    } else {
      // A panel opening or closing glides; a window resize follows instantly.
      smooth = !resized
      ;({ k, tx, ty } = fitted())
    }
  })

  // ---- Pointer and wheel input ----

  const pointers = new Map<number, { x: number; y: number }>()
  let down = { x: 0, y: 0 }
  /** True from the moment a press turns into a drag until the next press. */
  let moved = false

  const centroid = () => {
    let x = 0
    let y = 0
    for (const p of pointers.values()) {
      x += p.x
      y += p.y
    }
    return { x: x / pointers.size, y: y / pointers.size }
  }
  const spread = () => {
    const [a, b] = [...pointers.values()]
    return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
  }

  function onPointerDown(e: PointerEvent) {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    smooth = false
    if (pointers.size === 1) {
      moved = false
      down = { x: e.clientX, y: e.clientY }
      window.addEventListener('pointermove', onPointerMove)
      window.addEventListener('pointerup', onPointerUp)
      window.addEventListener('pointercancel', onPointerUp)
    }
  }

  function onPointerMove(e: PointerEvent) {
    const p = pointers.get(e.pointerId)
    if (!p) return
    const before = centroid()
    const spreadBefore = spread()
    p.x = e.clientX
    p.y = e.clientY
    if (!moved) {
      if (pointers.size === 1 && Math.hypot(p.x - down.x, p.y - down.y) < 5) return
      moved = true
      dragging = true
    }
    const after = centroid()
    touched = true
    tx += after.x - before.x
    ty += after.y - before.y
    if (spreadBefore > 0) {
      const rect = host.getBoundingClientRect()
      zoomAt(after.x - rect.left, after.y - rect.top, spread() / spreadBefore)
    } else {
      clamp()
    }
  }

  function onPointerUp(e: PointerEvent) {
    pointers.delete(e.pointerId)
    if (pointers.size) return
    dragging = false
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('pointerup', onPointerUp)
    window.removeEventListener('pointercancel', onPointerUp)
  }

  function onWheel(e: WheelEvent) {
    e.preventDefault()
    smooth = false
    touched = true
    const rect = host.getBoundingClientRect()
    const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY
    // Trackpad pinch arrives as ctrl+wheel with small deltas.
    zoomAt(e.clientX - rect.left, e.clientY - rect.top, Math.exp(-delta * (e.ctrlKey ? 0.01 : 0.0016)))
  }

  function onDoubleClick(e: MouseEvent) {
    const rect = host.getBoundingClientRect()
    smooth = true
    touched = true
    zoomAt(e.clientX - rect.left, e.clientY - rect.top, e.shiftKey ? 1 / 1.8 : 1.8)
  }

  $effect(() => {
    // Attached by hand: the handler must be non-passive to stop page zoom/scroll.
    host.addEventListener('wheel', onWheel, { passive: false })
    return () => host.removeEventListener('wheel', onWheel)
  })

  function pick(e: Event, id: string) {
    e.stopPropagation()
    if (!moved) onselect(id)
  }

  /** A tap that misses every marker still selects the nearest station within a fingertip. */
  function onBackgroundClick(e: MouseEvent) {
    if (moved) return
    const rect = host.getBoundingClientRect()
    const x = (e.clientX - rect.left - tx) / k
    const y = (e.clientY - rect.top - ty) / k
    let nearest: Stop | undefined
    let best = 20 / k
    for (const stop of model.stopList) {
      const d = Math.hypot(stop.x - x, stop.y - y)
      if (d < best) {
        best = d
        nearest = stop
      }
    }
    onselect(nearest?.station ?? null)
  }

  function onStationKey(e: KeyboardEvent, id: string) {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    onselect(id)
  }

  // ---- What is emphasised ----

  const lineDim = (line: string) => (route ? true : activeLine ? line !== activeLine : false)
  const stopDim = (stop: Stop) => (route ? !route.stopIds.has(stop.id) : activeLine ? stop.line !== activeLine : false)
  const stationDim = (station: Station) =>
    route ? !route.stationIds.has(station.id) : activeLine ? !station.lines.includes(activeLine) : false
  const marked = $derived(new Set([...endpoints, ...(selected ? [selected] : [])]))

  function halfRing(stop: Stop): string {
    const { x, y } = stop
    const r = STOP_R
    const arc = `A${r} ${r} 0 0 1 `
    if (stop.half === 'top') return `M${x - r} ${y}${arc}${x + r} ${y}`
    if (stop.half === 'bottom') return `M${x + r} ${y}${arc}${x - r} ${y}`
    if (stop.half === 'left') return `M${x} ${y + r}${arc}${x} ${y - r}`
    return `M${x} ${y - r}${arc}${x} ${y + r}`
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div
  bind:this={host}
  class="map"
  class:dragging
  onpointerdown={onPointerDown}
  onclick={onBackgroundClick}
  ondblclick={onDoubleClick}
>
  <svg width="100%" height="100%" aria-label="Схема метро">
    <g class="view" class:smooth style:transform="translate({tx}px, {ty}px) scale({k})">
      <g class="water">
        {#each model.water as d}
          <path {d} />
        {/each}
        {#each model.waterLabels as label}
          <text x={label.x} y={label.y} dy="0.35em" text-anchor="middle" class:land={label.land}>{label.text}</text>
        {/each}
      </g>

      {#each model.groups as group}
        {#if group.label}
          <g class="city" transform="translate({group.label.x} {group.label.y})" aria-hidden="true">
            <text text-anchor="middle">{group.title.toUpperCase()}</text>
            {#each group.lines as id, i}
              <g transform="translate({(i - (group.lines.length - 1) / 2) * 24} 19)">
                <circle r="9" fill="var(--line-{id})" />
                <text dy="0.35em" text-anchor="middle" fill="var(--on-line-{id})">{model.lines.get(id)!.badge}</text>
              </g>
            {/each}
          </g>
        {/if}
      {/each}

      <g class="runs">
        {#each runs as run}
          {#if haloed(run.line)}
            <path
              d={run.d}
              class="run casing"
              class:planned={run.style.planned}
              class:dim={lineDim(run.line)}
              stroke-width={runWidth(run) + 2.6}
            />
          {/if}
          <path
            d={run.d}
            class="run"
            class:planned={run.style.planned}
            class:hatched={hatched(run.line)}
            class:dim={lineDim(run.line)}
            stroke={lineColor(run.line, run.style.planned)}
            stroke-width={runWidth(run)}
          />
          {#if run.style.double}
            <path d={run.d} class="gap" class:dim={lineDim(run.line)} />
          {/if}
        {/each}
      </g>

      {#if route}
        <g class="runs taken">
          {#each route.edges as edge (edge.id)}
            {#if haloed(edge.line)}
              <path d={edge.d} class="run casing" stroke-width={runWidth(edge) + 2.6} />
            {/if}
            <path
              d={edge.d}
              class="run"
              class:hatched={hatched(edge.line)}
              stroke="var(--line-{edge.line})"
              stroke-width={runWidth(edge)}
            />
            {#if edge.style.double}
              <path d={edge.d} class="gap" />
            {/if}
          {/each}
        </g>
      {/if}

      <g class="links">
        {#each model.links as link}
          <line
            x1={link.a.x}
            y1={link.a.y}
            x2={link.b.x}
            y2={link.b.y}
            class={link.kind}
            class:planned={link.a.planned || link.b.planned}
            class:dim={stopDim(link.a) || stopDim(link.b)}
          />
        {/each}
        {#if route}
          {#each route.links as link}
            <line x1={link.a.x} y1={link.a.y} x2={link.b.x} y2={link.b.y} class="taken" class:walk={link.kind === 'walk'} />
          {/each}
        {/if}
      </g>

      <g class="stations">
        {#each model.stationList as station (station.id)}
          <g
            class="station"
            role="button"
            tabindex="0"
            aria-label={stationName(station.id)}
            onclick={(e) => pick(e, station.id)}
            onkeydown={(e) => onStationKey(e, station.id)}
          >
            {#each station.stops as stop (stop.id)}
              {@const color = lineColor(stop.line, stop.planned)}
              {@const halfWidth = (model.lines.get(stop.line)!.width + (stop.double ? 2 : 0)) / 2}
              {@const tickBack = stop.double || stop.planned ? halfWidth : 0}
              <g class="stop" class:planned={stop.planned} class:dim={stopDim(stop)}>
                {#if stop.marker === 'circle'}
                  <circle cx={stop.x} cy={stop.y} r={STOP_R} class="fill" />
                  {#if haloed(stop.line)}
                    <circle cx={stop.x} cy={stop.y} r={STOP_R} class="casing-ring" />
                  {/if}
                  {#if stop.half}
                    <path d={halfRing(stop)} class="ring" stroke={color} />
                  {:else}
                    <circle cx={stop.x} cy={stop.y} r={STOP_R} class="ring" stroke={color} />
                  {/if}
                {:else if stop.marker === 'tick'}
                  <line
                    x1={stop.x - stop.nx * tickBack}
                    y1={stop.y - stop.ny * tickBack}
                    x2={stop.x + stop.nx * (halfWidth + 5)}
                    y2={stop.y + stop.ny * (halfWidth + 5)}
                    class="tick"
                    stroke={color}
                  />
                {:else}
                  {#if haloed(stop.line)}
                    <line
                      x1={stop.x - stop.nx * 10.3}
                      y1={stop.y - stop.ny * 10.3}
                      x2={stop.x + stop.nx * 10.3}
                      y2={stop.y + stop.ny * 10.3}
                      class="terminus halo-bar"
                    />
                  {/if}
                  <line
                    x1={stop.x - stop.nx * 9}
                    y1={stop.y - stop.ny * 9}
                    x2={stop.x + stop.nx * 9}
                    y2={stop.y + stop.ny * 9}
                    class="terminus"
                    stroke={color}
                  />
                {/if}
              </g>
              {#if marked.has(station.id)}
                <circle cx={stop.x} cy={stop.y} r="10.5" class="halo" />
              {/if}
              <circle cx={stop.x} cy={stop.y} r="11" class="hit" />
            {/each}
          </g>
        {/each}
      </g>

      <g class="labels" aria-hidden="true">
        {#each model.stationList as station (station.id)}
          {#if station.label}
            {@const label = station.label}
            <text
              x={label.x}
              y={label.y}
              text-anchor={label.anchor}
              class="label"
              class:big={station.big}
              class:planned={station.planned}
              class:unnamed={station.unnamed}
              class:dim={stationDim(station)}
              onclick={(e) => pick(e, station.id)}
            >
              {#each label.lines as text, i}
                <tspan x={label.x} dy={i ? '1.2em' : '0.35em'}>{text}</tspan>
              {/each}
            </text>
          {/if}
        {/each}
      </g>
    </g>
  </svg>
</div>

<style>
  .map {
    position: absolute;
    inset: 0;
    overflow: hidden;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    cursor: grab;
  }
  .map.dragging {
    cursor: grabbing;
  }
  svg {
    display: block;
  }
  .view.smooth {
    transition: transform 0.45s cubic-bezier(0.22, 0.8, 0.24, 1);
  }

  .city {
    pointer-events: none;
    font-size: 9px;
    font-weight: 700;
  }
  .city > text {
    fill: var(--muted);
    font-size: 13px;
    letter-spacing: 0.14em;
  }

  .water path {
    fill: none;
    stroke: var(--water);
    stroke-width: 15;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .water text {
    font-size: 7.5px;
    font-weight: 500;
    fill: var(--water-ink);
    pointer-events: none;
  }
  .water text.land {
    fill: var(--muted);
  }

  .run,
  .gap {
    fill: none;
    stroke-linecap: butt;
    stroke-linejoin: round;
    pointer-events: none;
    transition: opacity 0.2s;
  }
  .run.planned {
    stroke-dasharray: 5 4;
    stroke-linecap: butt;
  }
  .run.hatched {
    stroke-dasharray: 2 1.4;
    stroke-linecap: butt;
  }
  .run.dim {
    opacity: 0.13;
  }
  /* Outline for very dark lines; transparent in the light theme. */
  .run.casing {
    stroke: var(--halo);
  }
  .run.casing.planned {
    opacity: 0.6;
  }
  .stop .casing-ring {
    fill: none;
    stroke: var(--halo);
    stroke-width: 5.6;
  }
  .terminus.halo-bar {
    stroke: var(--halo);
    stroke-width: 8.1;
  }
  /* Route pieces are separate paths; round caps hide the seams between them. */
  .taken .run,
  .taken .gap {
    stroke-linecap: round;
  }
  .taken .run.hatched {
    stroke-linecap: butt;
  }
  /* A thin gap down the middle turns a line into a double track. */
  .gap {
    stroke: var(--bg);
    stroke-width: 1.8;
  }
  .gap.dim {
    opacity: 0;
  }

  .links line {
    pointer-events: none;
    transition: opacity 0.2s;
  }
  .links .transfer {
    stroke: var(--connector);
    stroke-width: 3.2;
    stroke-linecap: round;
  }
  .links .walk {
    stroke: var(--muted);
    stroke-width: 1.6;
    stroke-dasharray: 0.1 3.4;
    stroke-linecap: round;
    opacity: 0.75;
  }
  .links .taken {
    stroke: var(--ink);
    stroke-width: 3.2;
    stroke-linecap: round;
  }
  .links .planned {
    opacity: 0.5;
  }
  .links .dim {
    opacity: 0.2;
  }

  .station {
    cursor: pointer;
    outline: none;
  }
  .stop {
    transition: opacity 0.2s;
  }
  .stop .fill {
    fill: var(--bg);
  }
  .stop .ring {
    fill: none;
    stroke-width: 3;
  }
  .stop .tick {
    stroke-width: 5;
  }
  .stop .terminus {
    stroke-width: 5.5;
  }
  .stop.dim {
    opacity: 0.16;
  }
  .hit {
    fill: transparent;
  }
  .halo {
    fill: none;
    stroke: var(--ink);
    stroke-width: 2;
    pointer-events: none;
  }
  .station:hover .ring,
  .station:focus-visible .ring {
    stroke-width: 4.2;
  }
  .station:focus-visible .hit {
    stroke: var(--ink);
    stroke-width: 1.5;
  }

  .label {
    font-size: 10px;
    font-weight: 600;
    letter-spacing: -0.005em;
    fill: var(--ink);
    stroke: var(--bg);
    stroke-width: 3px;
    stroke-linejoin: round;
    paint-order: stroke;
    cursor: pointer;
    transition: opacity 0.2s;
  }
  .label.big {
    font-size: 16px;
    font-weight: 700;
    letter-spacing: -0.015em;
    stroke-width: 4.5px;
  }
  .label.planned {
    fill: var(--muted);
  }
  /* Unnamed stations show their id, so it can be told apart from a real name. */
  .label.unnamed {
    fill: var(--muted);
    font-style: italic;
    font-weight: 500;
  }
  .label.dim {
    opacity: 0.22;
  }
</style>
