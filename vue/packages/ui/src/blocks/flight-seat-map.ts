/**
 * `FlightSeatMap` messages, types and the cabin model: how a layout becomes rows and
 * seats, and where an arrow key lands. Pure, so it can be checked without mounting.
 */

/** English defaults. Override per instance with `labels`. */
export const flightSeatMapMessages = {
  map: 'Seat map',
  row: 'Row',
  aisleColumn: 'Aisle',
  seat: 'Seat {seat}',
  window: 'Window',
  middle: 'Middle',
  aisle: 'Aisle',
  standard: 'Standard',
  'extra-legroom': 'Extra legroom',
  premium: 'Premium',
  available: 'Available',
  taken: 'Taken',
  legend: 'Seat types',
  selectedFor: 'selected for {name}',
  included: 'Included',
  passengers: 'Passengers',
  noSeat: 'No seat yet',
  total: 'Total',
  selected: 'Selected',
  clear: 'Remove seat for {name}',
  announce: 'Seat {seat} selected for {name}',
  announceCleared: 'Seat removed for {name}',
  hint: 'Pick a seat for {name}',
}

export type FlightSeatMapMessages = typeof flightSeatMapMessages

/** How a seat is sold: a plain seat, one with more room in front, or a premium cabin seat. */
export type SeatType = 'standard' | 'extra-legroom' | 'premium'

/** A run of rows that share a seat type and price. */
export interface SeatSection {
  /** First row number in the section. */
  from: number
  /** Last row number in the section, inclusive. */
  to: number
  /** Seat type for every seat in these rows. Default: "standard". */
  type?: SeatType
  /** Price of each seat in these rows, in the `currency` unit. Leave out or pass 0 for seats included in the fare. */
  price?: number
}

/** The cabin's shape: which seat letters sit where, and which rows exist. */
export interface SeatMapLayout {
  /** Seat letters from left to right; an empty string marks an aisle, e.g. ["A", "B", "C", "", "D", "E", "F"]. */
  columns: string[]
  /** Row ranges from front to back. Rows not covered by a section are not drawn. */
  sections: SeatSection[]
  /** Rows with an emergency exit beside them, marked in green at both edges of the cabin floor. */
  exitRows?: number[]
  /** Row numbers the airline skips, such as 13. */
  skipRows?: number[]
}

/** Someone travelling on the booking who needs a seat. */
export interface SeatPassenger {
  /** Stable id, used as the key in the selection map. */
  id: string
  /** Name shown in the switcher, the summary and seat labels. */
  name: string
}

/** Passenger id to seat id (such as "12A"), or null for a passenger without a seat. */
export type SeatSelection = Record<string, string | null>

export type Seat = {
  id: string
  row: number
  letter: string
  rowIndex: number
  col: number
  type: SeatType
  price: number
  position: 'window' | 'middle' | 'aisle'
}

export type CabinRow = {
  row: number
  type: SeatType
  exit: boolean
  sectionStart: boolean
  seats: (Seat | null)[]
}

export type SeatState = 'available' | 'taken' | 'mine' | 'other'

export function buildCabin(layout: SeatMapLayout) {
  const { columns } = layout
  const skip = new Set(layout.skipRows)
  const exits = new Set(layout.exitRows)
  const seatCols = columns.flatMap((c, i) => (c ? [i] : []))
  const first = seatCols[0]
  const last = seatCols[seatCols.length - 1]
  const rows: CabinRow[] = []
  const seats = new Map<string, Seat>()
  for (const section of layout.sections) {
    const type = section.type ?? 'standard'
    for (let n = section.from; n <= section.to; n++) {
      if (skip.has(n)) continue
      const rowIndex = rows.length
      const cells = columns.map((letter, i) => {
        if (!letter) return null
        const position =
          i === first || i === last
            ? 'window'
            : columns[i - 1] === '' || columns[i + 1] === ''
              ? 'aisle'
              : 'middle'
        const seat: Seat = {
          id: `${n}${letter}`,
          row: n,
          letter,
          rowIndex,
          col: seatCols.indexOf(i),
          type,
          price: section.price ?? 0,
          position,
        }
        seats.set(seat.id, seat)
        return seat
      })
      rows.push({
        row: n,
        type,
        exit: exits.has(n),
        sectionStart: n === section.from && rowIndex > 0,
        seats: cells,
      })
    }
  }
  const grid = rows.map(r => r.seats.filter((s): s is Seat => s !== null))
  return { rows, seats, grid }
}

export type Cabin = ReturnType<typeof buildCabin>

/* -------------------------------------------------------------------------- */
/* Geometry (px). The cabin is laid out flat, then tipped back in 3D.         */
/* -------------------------------------------------------------------------- */

/** Seat footprint on the floor: width across the cabin, depth along it. */
export const SEAT_W = 58
export const SEAT_D = 52
/** Seatback height, and how far a head peeks over it. */
export const BACK_H = 46
export const PEEK = 19
export const HEAD = 25
export const AISLE_W = 42
/** Floor margin between the seats and the cabin's edge. */
export const PAD = 30
/** How far the rounding at each end of the cabin reaches along it. */
export const END = 110
/** Camera distance for the stage's perspective. */
export const PERSPECTIVE = 2400
/** Space between rows: more in front of extra legroom rows, which is the point of them. */
export const PITCH: Record<SeatType, number> = { standard: 10, 'extra-legroom': 26, premium: 16 }

/** The cabin settling into its tilt on entry: a heavy, unhurried, critically damped glide, slower than any UI spring because it moves the whole scene. */
export const CABIN_SETTLE = { stiffness: 90, damping: 19, mass: 1 }

/** Hair colours for travellers already seated, picked per seat so the cabin looks lived in. */
export const HAIR = ['#2f2a26', '#5b4030', '#a7804f', '#8f8f8f', '#1f1f1f', '#6e3b2a']
/** Skin tones for the ears of travellers already seated. */
export const SKIN = ['#e3b48f', '#c68d64', '#8d5a3b', '#f0c9a8', '#5f3a26']

export function hash(value: string) {
  let h = 0
  for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) | 0
  return Math.abs(h)
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/)
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '')).toUpperCase()
}

// The theme has no success/warning tokens yet; both fall back to the Tailwind hues of the original.
const SUCCESS = 'var(--beui-success, oklch(59.6% .145 163.225))'
const WARNING = 'var(--beui-warning, oklch(66.6% .179 58.318))'
const FOREGROUND = 'var(--beui-foreground)'
const BACKGROUND = 'var(--beui-background)'

/** Seat fabrics, as CSS colours built from the theme so both modes stay in key. */
export const FABRIC: Record<SeatType | 'taken' | 'picked', string> = {
  standard: `color-mix(in oklab, ${FOREGROUND} 22%, ${BACKGROUND})`,
  'extra-legroom': `color-mix(in oklab, ${SUCCESS} 55%, ${BACKGROUND})`,
  premium: `color-mix(in oklab, ${WARNING} 62%, ${BACKGROUND})`,
  taken: `color-mix(in oklab, ${FOREGROUND} 11%, ${BACKGROUND})`,
  picked: 'var(--beui-primary)',
}

export const NAV_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'])

/** The seat a navigation key lands on from `at`, or undefined at an edge. */
export function stepSeat(grid: Seat[][], at: Seat, key: string, ctrlKey: boolean): Seat | undefined {
  const row = grid[at.rowIndex]
  if (!row) return undefined
  // Up and down keep the seat letter when the next row has it, else the nearest
  // column, so cabins with narrower rows still step cleanly.
  const sameColumn = (r: Seat[] | undefined) =>
    r?.find(s => s.letter === at.letter) ??
    r?.reduce<Seat | undefined>(
      (best, s) => (!best || Math.abs(s.col - at.col) < Math.abs(best.col - at.col) ? s : best),
      undefined,
    )
  switch (key) {
    case 'ArrowLeft':
      return row[row.indexOf(at) - 1]
    case 'ArrowRight':
      return row[row.indexOf(at) + 1]
    case 'ArrowUp':
      return sameColumn(grid[at.rowIndex - 1])
    case 'ArrowDown':
      return sameColumn(grid[at.rowIndex + 1])
    case 'Home':
      return ctrlKey ? grid[0]?.[0] : row[0]
    case 'End':
      return ctrlKey ? grid[grid.length - 1]?.at(-1) : row.at(-1)
    case 'PageUp':
      return sameColumn(grid[Math.max(at.rowIndex - 5, 0)])
    case 'PageDown':
      return sameColumn(grid[Math.min(at.rowIndex + 5, grid.length - 1)])
    default:
      return undefined
  }
}
