import { model } from './model'
import type { Edge, Link, Stop } from './types'

export interface RouteLeg {
  line: string
  /** Stay on the train from the preceding leg as its line changes. */
  continuation: boolean
  /** Stops along the leg, including the one boarded at and the one alighted at. */
  stops: Stop[]
}

/** One line of the itinerary: a ride on a line, or a walk between platforms or stations. */
export type RouteStep = { kind: 'ride'; leg: RouteLeg } | { kind: 'walk'; to: string }

export interface Route {
  legs: RouteLeg[]
  steps: RouteStep[]
  /** Stations passed after the starting one. */
  stopCount: number
  transfers: number
  edges: Edge[]
  links: Link[]
  stationIds: Set<string>
  stopIds: Set<string>
}

interface Hop {
  to: string
  cost: number
  edge?: Edge
  link?: Link
}

// Costs are in rough "minutes": there are no timetables, so distance on the
// scheme stands in for travel time, and changing trains carries a penalty.
const RIDE_PER_UNIT = 1 / 70
const STOP_DWELL = 1
const TRANSFER = 4
const WALK_PER_UNIT = 1 / 25

const graph = new Map<string, Hop[]>()
const hop = (from: string, h: Hop) => {
  const list = graph.get(from)
  if (list) list.push(h)
  else graph.set(from, [h])
}
for (const edge of model.edges) {
  if (edge.planned) continue
  // Open track remains usable past a platform that has not opened yet.
  const cost = (to: string) => edge.length * RIDE_PER_UNIT + (model.stops.get(to)?.planned ? 0 : STOP_DWELL)
  hop(edge.a, { to: edge.b, cost: cost(edge.b), edge })
  hop(edge.b, { to: edge.a, cost: cost(edge.a), edge })
}
for (const station of model.stationList) {
  // Any stop of a station can be reached from any other one.
  const open = station.stops.filter((s) => !s.planned)
  for (const a of open) {
    for (const b of open) {
      if (a === b) continue
      const continuation = model.links.find((link) => link.kind === 'continuation' &&
        ((link.a === a && link.b === b) || (link.a === b && link.b === a)))
      const link: Link = continuation ?? { a, b, kind: a.walkingTransfer || b.walkingTransfer ? 'walk' : 'transfer' }
      const cost = continuation ? 0 : TRANSFER + Math.hypot(a.x - b.x, a.y - b.y) * WALK_PER_UNIT
      hop(a.id, { to: b.id, cost, link })
    }
  }
}
for (const link of model.links) {
  // Walks inside one station are already covered by the complete graph above.
  if (link.kind !== 'walk' || link.a.station === link.b.station || link.a.planned || link.b.planned) continue
  const cost = TRANSFER + Math.hypot(link.a.x - link.b.x, link.a.y - link.b.y) * WALK_PER_UNIT
  hop(link.a.id, { to: link.b.id, cost, link })
  hop(link.b.id, { to: link.a.id, cost, link })
}

/** Whether a station can be a start or an end of a trip. */
export function isRoutable(stationId: string): boolean {
  return !!model.stations.get(stationId)?.stops.some((s) => !s.planned)
}

export function findRoute(fromId: string, toId: string): Route | null {
  const from = model.stations.get(fromId)
  const to = model.stations.get(toId)
  if (!from || !to || from === to) return null

  const targets = new Set(to.stops.filter((s) => !s.planned).map((s) => s.id))
  const dist = new Map<string, number>()
  const via = new Map<string, { from: string; hop: Hop }>()
  const done = new Set<string>()
  for (const s of from.stops) if (!s.planned) dist.set(s.id, 0)

  let end: string | undefined
  // The graph has ~150 nodes, so a linear scan for the nearest one is plenty.
  for (;;) {
    let cur: string | undefined
    let best = Infinity
    for (const [id, d] of dist) {
      if (!done.has(id) && d < best) {
        best = d
        cur = id
      }
    }
    if (cur === undefined) return null
    if (targets.has(cur)) {
      end = cur
      break
    }
    done.add(cur)
    for (const h of graph.get(cur) ?? []) {
      const d = best + h.cost
      if (d < (dist.get(h.to) ?? Infinity)) {
        dist.set(h.to, d)
        via.set(h.to, { from: cur, hop: h })
      }
    }
  }

  const hops: Hop[] = []
  let start = end
  for (let step = via.get(start); step; step = via.get(start)) {
    hops.unshift(step.hop)
    start = step.from
  }

  const route: Route = {
    legs: [],
    steps: [],
    stopCount: 0,
    transfers: 0,
    edges: [],
    links: [],
    stationIds: new Set(),
    stopIds: new Set(),
  }
  const visit = (id: string): Stop | undefined => {
    const stop = model.stops.get(id)
    if (stop && !stop.planned) {
      route.stopIds.add(stop.id)
      route.stationIds.add(stop.station)
      return stop
    }
  }
  visit(start)

  let leg: RouteLeg | undefined
  let connection: Link['kind'] | undefined
  let at = start
  for (const h of hops) {
    if (h.edge) {
      if (!leg || leg.line !== h.edge.line) {
        leg = {
          line: h.edge.line,
          continuation: route.legs.length > 0 && connection === 'continuation',
          stops: [model.stops.get(at)!],
        }
        route.legs.push(leg)
        route.steps.push({ kind: 'ride', leg })
        connection = undefined
      }
      route.edges.push(h.edge)
      // Junctions are not stops: the train just passes through.
      const stop = visit(h.to)
      if (stop) leg.stops.push(stop)
    } else if (h.link) {
      route.links.push(h.link)
      const reached = visit(h.to)!
      if (h.link.kind === 'walk') route.steps.push({ kind: 'walk', to: reached.station })
      // A continuation after a walk/transfer must not hide that train change.
      if (h.link.kind !== 'continuation' || !connection) connection = h.link.kind
      leg = undefined
    }
    at = h.to
  }

  route.stopCount = route.legs.reduce((n, l) => n + l.stops.length - 1, 0)
  route.transfers = route.legs.filter((leg, i) => i > 0 && !leg.continuation).length
  return route
}
