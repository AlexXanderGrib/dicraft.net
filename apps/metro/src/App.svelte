<script lang="ts">
  import Icon from './components/Icon.svelte'
  import Legend from './components/Legend.svelte'
  import MetroMap from './components/MetroMap.svelte'
  import RoutePanel from './components/RoutePanel.svelte'
  import Search from './components/Search.svelte'
  import StationCard from './components/StationCard.svelte'
  import { model } from './lib/model'
  import { findRoute, isRoutable } from './lib/route'

  // ---- Theme ----

  const system = matchMedia('(prefers-color-scheme: dark)')
  const savedTheme = () => {
    try {
      return localStorage.getItem('theme')
    } catch {
      return null
    }
  }
  let dark = $state(document.documentElement.classList.contains('dark'))

  $effect(() => {
    document.documentElement.classList.toggle('dark', dark)
  })
  $effect(() => {
    // Follow the system theme until the user picks one by hand.
    const follow = () => {
      if (!savedTheme()) dark = system.matches
    }
    system.addEventListener('change', follow)
    return () => system.removeEventListener('change', follow)
  })

  function toggleTheme() {
    dark = !dark
    try {
      localStorage.setItem('theme', dark ? 'dark' : 'light')
    } catch {
      // Private mode: the choice just won't survive a reload.
    }
  }

  /** Readable text colour for a badge filled with `hex`. */
  function onColor(hex: string): string {
    const n = parseInt(hex.slice(1), 16)
    const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => {
      const c = v / 255
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.42 ? '#15171c' : '#ffffff'
  }

  const lineVars = $derived(
    model.lineList
      .map((line) => {
        const color = dark && line.dark ? line.dark : line.color
        return `--line-${line.id}:${color};--on-line-${line.id}:${onColor(color)}`
      })
      .join(';'),
  )

  // ---- Layout ----

  const wideQuery = matchMedia('(min-width: 640px)')
  let wide = $state(wideQuery.matches)
  $effect(() => {
    const update = () => (wide = wideQuery.matches)
    wideQuery.addEventListener('change', update)
    return () => wideQuery.removeEventListener('change', update)
  })
  /** Height of the bottom sheet on phones (station card, route, legend). */
  let sheetHeight = $state(0)
  // Keep the fitted map clear of the sidebar (desktop) or the top/bottom bars (phone).
  const padding = $derived(
    wide
      ? { top: 16, right: 16, bottom: 16, left: 376 }
      : { top: 122, right: 8, bottom: sheetHeight + 24, left: 8 },
  )
  let legendOpen = $state(wideQuery.matches)

  function pinLine(line: string) {
    pinnedLine = pinnedLine === line ? null : line
    // On a phone the open legend hides the map, so get it out of the way.
    if (!wide && pinnedLine) legendOpen = false
  }

  // ---- Selection and route ----

  let map: MetroMap
  let search: Search
  let selected = $state<string | null>(null)
  let from = $state<string | null>(null)
  let to = $state<string | null>(null)
  let pinnedLine = $state<string | null>(null)
  let hoverLine = $state<string | null>(null)

  const route = $derived(from && to ? findRoute(from, to) : null)
  const endpoints = $derived([from, to].filter((id): id is string => !!id))

  function select(id: string | null) {
    // With one end of a route chosen, the next station tapped becomes the other end.
    const waiting = (from === null) !== (to === null)
    if (id && waiting && id !== (from ?? to) && isRoutable(id)) {
      if (from) to = id
      else from = id
      selected = null
      return
    }
    selected = id
  }

  function setEnd(end: 'from' | 'to') {
    if (!selected) return
    if (end === 'from') {
      from = selected
      if (to === selected) to = null
    } else {
      to = selected
      if (from === selected) from = null
    }
    selected = null
  }

  function clearRoute() {
    from = null
    to = null
  }

  function onKey(e: KeyboardEvent) {
    const typing = e.target instanceof HTMLInputElement
    if (e.key === 'Escape') {
      if (selected) selected = null
      else if (from || to) clearRoute()
      else pinnedLine = null
    } else if (e.key === '/' && !typing) {
      e.preventDefault()
      search.focus()
    } else if ((e.key === '+' || e.key === '=') && !typing) {
      map.zoom(1.4)
    } else if (e.key === '-' && !typing) {
      map.zoom(1 / 1.4)
    } else if (e.key === '0' && !typing) {
      map.reset()
    }
  }
</script>

<svelte:window onkeydown={onKey} />

<div class="relative h-full w-full overflow-hidden bg-bg text-ink" style={lineVars}>
  <!-- Panels come first in the DOM so keyboard focus reaches them before the map. -->
  <div
    class="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between gap-3 p-3 sm:w-[22.5rem] sm:justify-start"
  >
    <header class="panel pointer-events-auto flex-none p-2.5">
      <div class="mb-2 flex items-center gap-2 pl-1">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke-width="3" stroke-linecap="round" aria-hidden="true">
          <path d="M5 18V9a4 4 0 0 1 4-4h3a4 4 0 0 1 4 4v6a4 4 0 0 0 4 4" stroke="var(--line-1)" />
          <circle cx="5" cy="18" r="2.6" fill="var(--bg)" stroke="var(--line-5)" stroke-width="2.4" />
          <circle cx="19.5" cy="19" r="2.6" fill="var(--bg)" stroke="var(--line-6)" stroke-width="2.4" />
        </svg>
        <h1 class="flex-1 text-[0.95rem] font-bold tracking-tight">Метро DiCraft</h1>
        <button
          type="button"
          class="icon-btn"
          aria-label={dark ? 'Светлая тема' : 'Тёмная тема'}
          title={dark ? 'Светлая тема' : 'Тёмная тема'}
          onclick={toggleTheme}
        >
          <Icon name={dark ? 'sun' : 'moon'} />
        </button>
      </div>
      <Search
        bind:this={search}
        onpick={(id) => {
          select(id)
          map.focusStation(id)
        }}
      />
    </header>

    <div class="pointer-events-auto flex min-h-0 flex-col gap-3 max-sm:max-h-[62%]" bind:clientHeight={sheetHeight}>
      {#if selected}
        <div class="flex-none">
          <StationCard
            id={selected}
            onfrom={() => setEnd('from')}
            onto={() => setEnd('to')}
            onclose={() => (selected = null)}
          />
        </div>
      {/if}
      {#if from || to}
        <div class="scroll min-h-0 overflow-y-auto rounded-2xl">
          <RoutePanel
            {from}
            {to}
            {route}
            onswap={() => ([from, to] = [to, from])}
            onclear={clearRoute}
          />
        </div>
      {/if}
      <Legend
        bind:open={legendOpen}
        pinned={pinnedLine}
        onhover={(line) => (hoverLine = line)}
        onpin={pinLine}
      />
    </div>
  </div>

  <div class="panel absolute right-3 bottom-3 z-10 hidden flex-col p-1 sm:flex">
    <button type="button" class="icon-btn" aria-label="Приблизить" title="Приблизить" onclick={() => map.zoom(1.5)}>
      <Icon name="plus" />
    </button>
    <button type="button" class="icon-btn" aria-label="Отдалить" title="Отдалить" onclick={() => map.zoom(1 / 1.5)}>
      <Icon name="minus" />
    </button>
    <button type="button" class="icon-btn" aria-label="Вся схема" title="Вся схема" onclick={() => map.reset()}>
      <Icon name="fit" />
    </button>
  </div>

  <MetroMap
    bind:this={map}
    {selected}
    {endpoints}
    {route}
    activeLine={hoverLine ?? pinnedLine}
    {padding}
    onselect={select}
  />
</div>
