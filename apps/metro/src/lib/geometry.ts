export interface Vertex {
  x: number
  y: number
  /** Corner radius; 0 keeps the corner sharp. */
  r: number
}

const f = (n: number) => Math.round(n * 100) / 100

/**
 * Turns a polyline into SVG path commands with circular fillets at the corners.
 *
 * `cmds[0]` is the `M` to the first vertex; `cmds[i]` moves the pen from where
 * vertex `i - 1` left it to vertex `i` (or, for a rounded corner, just past it).
 * A vertex with `r = 0` is passed through exactly, so a path can be cut there.
 */
export function pathCommands(vs: Vertex[]): string[] {
  const cmds: string[] = []
  vs.forEach((v, i) => {
    if (i === 0) {
      cmds.push(`M${f(v.x)} ${f(v.y)}`)
      return
    }
    const p = vs[i - 1]
    const n = vs[i + 1]
    if (!n || v.r <= 0) {
      cmds.push(`L${f(v.x)} ${f(v.y)}`)
      return
    }
    const inLen = Math.hypot(v.x - p.x, v.y - p.y)
    const outLen = Math.hypot(n.x - v.x, n.y - v.y)
    const ix = (v.x - p.x) / inLen
    const iy = (v.y - p.y) / inLen
    const ox = (n.x - v.x) / outLen
    const oy = (n.y - v.y) / outLen
    const cross = ix * oy - iy * ox
    const dot = ix * ox + iy * oy
    if (Math.abs(cross) < 1e-3) {
      cmds.push(`L${f(v.x)} ${f(v.y)}`)
      return
    }
    const half = Math.acos(Math.max(-1, Math.min(1, dot))) / 2
    // Distance from the corner to where the arc touches each leg; a leg shared
    // with another rounded corner is split between the two.
    const t = Math.min(
      v.r * Math.tan(half),
      inLen * (i > 1 && p.r > 0 ? 0.5 : 1),
      outLen * (i + 1 < vs.length - 1 && n.r > 0 ? 0.5 : 1),
    )
    const r = t / Math.tan(half)
    const ax = v.x - ix * t
    const ay = v.y - iy * t
    const bx = v.x + ox * t
    const by = v.y + oy * t
    cmds.push(`L${f(ax)} ${f(ay)}A${f(r)} ${f(r)} 0 0 ${cross > 0 ? 1 : 0} ${f(bx)} ${f(by)}`)
  })
  return cmds
}

export function polylineLength(vs: Vertex[]): number {
  let len = 0
  for (let i = 1; i < vs.length; i++) len += Math.hypot(vs[i].x - vs[i - 1].x, vs[i].y - vs[i - 1].y)
  return len
}
