export type Anchor = 'start' | 'middle' | 'end'
export type Marker = 'circle' | 'tick' | 'end'
export type Half = 'top' | 'bottom' | 'left' | 'right'
export type LineKind = 'metro' | 'rail' | 'express' | 'shuttle' | 'tram'

/** How a stretch of track is drawn and whether trains run on it. */
export interface TrackStyle {
  /** Under construction: drawn dashed, not used for routing. */
  planned: boolean
  /** Double capacity: drawn as a double track. */
  double: boolean
  /** Secondary branch: drawn thinner. */
  thin: boolean
}

export interface StopOpts {
  /** Planned platform on an open line: trains pass through without stopping or transferring. */
  planned?: boolean
  /** Force a terminus bar. Otherwise the marker follows the station: circle for an interchange, bar for the
   *  end of a line, tick for everything else. */
  marker?: 'end'
  /** For ticks: which side of the track the tick points to (rough direction). Default: towards the label. */
  tick?: [number, number]
  /** Draw only half of the ring — for two lines sharing one marker. */
  half?: Half
  /** Transfers to other lines at this station use a walking connection. */
  walkingTransfer?: boolean
}

export type TrackItem =
  | { t: 'stop'; station: string; x?: number; y?: number; opts: StopOpts }
  | { t: 'way'; x: number; y: number; r: number }
  | { t: 'junction'; id: string; x?: number; y?: number }
  | { t: 'style'; patch: Partial<TrackStyle> }

export interface LineDef {
  id: string
  /** Number shown in the badge; lines without a number get a plain dot. */
  badge?: string
  name: string
  color: string
  /** Colour override for the dark theme (for colours that vanish on dark). */
  dark?: string
  /** Outline the line in the dark theme so a very dark colour (black) stays visible. */
  halo?: boolean
  kind?: LineKind
  note?: string
  /** Stroke width in map units, default 6. */
  width?: number
  /** Lower layers are drawn beneath other lines, including their planned tracks. */
  layer?: number
  tracks: TrackItem[][]
}

export interface StationDef {
  /** `null` for stations that have no name on the map yet. */
  name: string | null
  label?: { x: number; y: number; anchor: Anchor }
  /** Major hub: larger label. */
  big?: boolean
}

export interface GroupDef {
  title: string
  /** City name and local line badges on the map. */
  label?: { x: number; y: number }
  lines: string[]
}

// ---- Built model ----

export interface Stop {
  id: string
  line: string
  station: string
  x: number
  y: number
  marker: Marker
  half?: Half
  walkingTransfer: boolean
  planned: boolean
  /** At least one adjoining stretch of this line has double capacity. */
  double: boolean
  /** Unit normal of the track at the stop (direction of the tick / terminus bar). */
  nx: number
  ny: number
}

export interface Station {
  id: string
  name: string | null
  label?: { x: number; y: number; anchor: Anchor; lines: string[] }
  big: boolean
  /** No name yet: the label shows the station id instead. */
  unnamed: boolean
  stops: Stop[]
  lines: string[]
  planned: boolean
  /** Stations reachable on foot (drawn as dotted walkways). */
  walks: string[]
}

export interface Line extends Omit<LineDef, 'tracks'> {
  width: number
  kind: LineKind
  stations: string[]
  /** Stretches with doubled capacity, as [first station, last station] names. */
  doubled: [string, string][]
  hasPlanned: boolean
}

/** A drawable stretch of one line with a uniform style. */
export interface Run {
  line: string
  d: string
  style: TrackStyle
}

/** Track between two neighbouring routing nodes (stops or junctions). */
export interface Edge extends Run {
  id: number
  a: string
  b: string
  length: number
  planned: boolean
}

export interface Link {
  a: Stop
  b: Stop
  kind: 'transfer' | 'walk' | 'continuation'
}
