import * as data from '../data/network'
import { pathCommands, polylineLength, type Vertex } from './geometry'
import type { Edge, Line, Link, Run, Station, Stop, TrackStyle } from './types'

interface TrackVertex extends Vertex {
  /** Routing node sitting on this vertex: a stop id or a junction id. */
  node?: string
  /** Style of the track leading into this vertex. */
  style: TrackStyle
}

function build() {
  const stops = new Map<string, Stop>()
  const junctions = new Map<string, { x: number; y: number }>()
  const runs: Run[] = []
  const edges: Edge[] = []
  const lines = new Map<string, Line>()
  /** Explicit tick direction from the data. */
  const hints = new Map<string, [number, number]>()
  /** How often a stop is visited by tracks, and how often it is the first or last vertex of one. */
  const visits = new Map<string, number>()
  const endVisits = new Map<string, number>()
  const forcedEnd = new Set<string>()
  const bump = (m: Map<string, number>, id: string) => m.set(id, (m.get(id) ?? 0) + 1)

  for (const def of data.lines) {
    const { tracks, ...rest } = def
    const line: Line = {
      ...rest,
      width: def.width ?? 6,
      kind: def.kind ?? 'metro',
      stations: [],
      doubled: [],
      hasPlanned: false,
    }
    lines.set(def.id, line)

    for (const track of tracks) {
      let style: TrackStyle = { planned: false, double: false, thin: false }
      const vs: TrackVertex[] = []

      for (const item of track) {
        if (item.t === 'style') {
          style = { ...style, ...item.patch }
        } else if (item.t === 'way') {
          vs.push({ x: item.x, y: item.y, r: item.r, style })
        } else if (item.t === 'junction') {
          const id = `${def.id}:@${item.id}`
          let at = junctions.get(id)
          if (!at) {
            if (item.x === undefined || item.y === undefined) throw new Error(`Junction ${id} has no position`)
            at = { x: item.x, y: item.y }
            junctions.set(id, at)
          }
          vs.push({ ...at, r: 0, node: id, style })
        } else {
          if (!data.stations[item.station]) throw new Error(`Unknown station "${item.station}" on line ${def.id}`)
          const id = `${def.id}:${item.station}`
          let stop = stops.get(id)
          if (!stop) {
            if (item.x === undefined || item.y === undefined) throw new Error(`Stop ${id} has no position`)
            stop = {
              id,
              line: def.id,
              station: item.station,
              x: item.x,
              y: item.y,
              marker: 'circle',
              half: item.opts.half,
              walkingTransfer: item.opts.walkingTransfer ?? false,
              planned: item.opts.planned ?? false,
              double: false,
              nx: 0,
              ny: 0,
            }
            stops.set(id, stop)
            if (item.opts.tick) hints.set(id, item.opts.tick)
            if (item.opts.marker === 'end') forcedEnd.add(id)
            if (!line.stations.includes(item.station)) line.stations.push(item.station)
          }
          vs.push({ x: stop.x, y: stop.y, r: 0, node: id, style })
        }
      }

      // Orient ticks and terminus bars across the track, ticks towards the label.
      vs.forEach((v, i) => {
        const stop = v.node ? stops.get(v.node) : undefined
        if (!stop) return
        // Segment i carries vertex i's style; include both sides of a style boundary.
        stop.double ||= (i > 0 && v.style.double) || (vs[i + 1]?.style.double ?? false)
        bump(visits, stop.id)
        if (vs.length > 1 && (i === 0 || i === vs.length - 1)) bump(endVisits, stop.id)
        const a = vs[i - 1] ?? v
        const b = vs[i + 1] ?? v
        const len = Math.hypot(b.x - a.x, b.y - a.y)
        if (!len) return
        let nx = -(b.y - a.y) / len
        let ny = (b.x - a.x) / len
        const label = data.stations[stop.station].label
        const toward = hints.get(stop.id) ?? (label ? [label.x - stop.x, label.y - stop.y] : undefined)
        if (toward && nx * toward[0] + ny * toward[1] < 0) {
          nx = -nx
          ny = -ny
        }
        stop.nx = nx
        stop.ny = ny
      })

      if (vs.length < 2) continue
      const cmds = pathCommands(vs)
      const slice = (from: number, to: number) =>
        `M${vs[from].x} ${vs[from].y}` + cmds.slice(from + 1, to + 1).join('')

      // Drawable runs: maximal stretches with the same style. Segment `i` (from
      // vertex `i - 1` to `i`) carries the style stored on vertex `i`.
      const key = (s: TrackStyle) => `${+s.planned}${+s.double}${+s.thin}`
      let start = 0
      for (let i = 1; i < vs.length; i++) {
        if (i < vs.length - 1 && key(vs[i + 1].style) === key(vs[i].style)) continue
        const runStyle = vs[i].style
        runs.push({ line: def.id, d: slice(start, i), style: runStyle })
        if (runStyle.planned) line.hasPlanned = true
        if (runStyle.double) {
          const names = vs
            .slice(start, i + 1)
            .map((v) => (v.node ? stops.get(v.node) : undefined))
            .filter((s): s is Stop => !!s)
            .map((s) => data.stations[s.station].name ?? '—')
          if (names.length > 1) line.doubled.push([names[0], names[names.length - 1]])
        }
        start = i
      }

      // Routing edges between neighbouring nodes.
      let prev = -1
      vs.forEach((v, i) => {
        if (!v.node) return
        if (prev >= 0) {
          edges.push({
            id: edges.length,
            line: def.id,
            a: vs[prev].node!,
            b: v.node,
            d: slice(prev, i),
            style: vs[prev + 1].style,
            length: polylineLength(vs.slice(prev, i + 1)),
            planned: vs.slice(prev + 1, i + 1).some((s) => s.style.planned),
          })
        }
        prev = i
      })
    }
  }

  // One rule for every station: a circle where lines meet, a bar where a line ends, a tick otherwise.
  const stopsAt = new Map<string, number>()
  for (const stop of stops.values()) bump(stopsAt, stop.station)
  for (const stop of stops.values()) {
    if (forcedEnd.has(stop.id)) stop.marker = 'end'
    else if (stopsAt.get(stop.station)! > 1) stop.marker = 'circle'
    else if (endVisits.get(stop.id) === visits.get(stop.id)) stop.marker = 'end'
    else stop.marker = 'tick'
  }

  // Platforms can be planned explicitly, or reached only by planned track.
  for (const stop of stops.values()) {
    const own = edges.filter((e) => e.a === stop.id || e.b === stop.id)
    if (own.length && own.every((e) => e.planned)) stop.planned = true
  }

  const stations = new Map<string, Station>()
  for (const [id, def] of Object.entries(data.stations)) {
    const own = [...stops.values()].filter((s) => s.station === id)
    if (!own.length) throw new Error(`Station "${id}" is not on any line`)
    stations.set(id, {
      id,
      name: def.name,
      label: def.label ? { ...def.label, lines: (def.name ?? id).split('\n') } : undefined,
      big: def.big ?? false,
      unnamed: def.name === null,
      stops: own,
      lines: own.map((s) => s.line),
      planned: own.every((s) => s.planned),
      walks: [],
    })
  }

  const links: Link[] = []
  // Transfers inside a station: connect its stops with a minimal spanning tree.
  for (const station of stations.values()) {
    const rest = station.stops.slice(1)
    const tree = station.stops.slice(0, 1)
    while (rest.length) {
      let best: { d: number; a: Stop; i: number } | undefined
      for (const a of tree) {
        rest.forEach((b, i) => {
          const d = Math.hypot(a.x - b.x, a.y - b.y)
          if (!best || d < best.d) best = { d, a, i }
        })
      }
      const [b] = rest.splice(best!.i, 1)
      const a = best!.a
      links.push({ a, b, kind: a.walkingTransfer || b.walkingTransfer ? 'walk' : 'transfer' })
      tree.push(b)
    }
  }
  for (const [a, b] of data.continuations) {
    const sa = stops.get(a)
    const sb = stops.get(b)
    if (!sa || !sb || sa.station !== sb.station || sa.line === sb.line) {
      throw new Error(`Invalid line continuation ${a} — ${b}`)
    }
    const existing = links.find((link) =>
      (link.a === sa && link.b === sb) || (link.a === sb && link.b === sa),
    )
    if (existing) existing.kind = 'continuation'
    else links.push({ a: sa, b: sb, kind: 'continuation' })
  }
  for (const [a, b] of data.walks) {
    const sa = stops.get(a)
    const sb = stops.get(b)
    if (!sa || !sb) throw new Error(`Unknown stop in walk ${a} — ${b}`)
    links.push({ a: sa, b: sb, kind: 'walk' })
    const add = (from: Stop, to: Stop) => {
      const walks = stations.get(from.station)!.walks
      if (!walks.includes(to.station)) walks.push(to.station)
    }
    add(sa, sb)
    add(sb, sa)
  }

  // Identically named stops can be in different cities or on different modes.
  // Keep the short signs on the map and qualify names in search and itineraries.
  const byName = new Map<string, Station[]>()
  for (const station of stations.values()) {
    if (!station.name) continue
    const peers = byName.get(station.name) ?? []
    peers.push(station)
    byName.set(station.name, peers)
  }
  const qualifiers = new Map<string, string>()
  for (const peers of byName.values()) {
    if (peers.length < 2) continue
    for (const station of peers) {
      const line = lines.get(station.lines[0])!
      const group = data.groups.find((group) => group.lines.includes(line.id))
      if (!group) continue
      const sameGroup = peers.some((other) => other !== station && group.lines.includes(other.lines[0]))
      const mode = line.kind === 'tram' ? 'трамвай' : 'метро'
      qualifiers.set(station.id, sameGroup ? mode : group.title)
    }
  }

  const water = data.water.map((poly) =>
    pathCommands(poly.map(([x, y, r]) => ({ x, y, r: r ?? 0 }))).join(''),
  )

  return {
    lines,
    lineList: [...lines.values()],
    stations,
    stationList: [...stations.values()],
    qualifiers,
    stops,
    stopList: [...stops.values()],
    junctions,
    runs,
    edges,
    links,
    water,
    waterLabels: data.waterLabels,
    groups: data.groups,
    bounds: data.bounds,
  }
}

export const model = build()

/** Display name of a station, for stations that have none on the scheme. */
export function stationName(id: string): string {
  const name = model.stations.get(id)?.name?.replace('\n', ' ') ?? `Без названия (${id})`
  const qualifier = model.qualifiers.get(id)
  return qualifier ? `${name} · ${qualifier}` : name
}
