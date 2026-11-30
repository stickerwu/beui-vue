import type { InjectionKey, Ref } from 'vue'

export type TooltipSide = 'top' | 'right' | 'bottom' | 'left'
export type TooltipAlign = 'start' | 'center' | 'end'
export type TooltipPoint = { x: number; y: number }

export interface TooltipTiming {
  /** Delay before a hover opens a tooltip (ms). */
  delay: Readonly<Ref<number>>
  /** Delay before a tooltip closes once the pointer has left it (ms). */
  closeDelay: Readonly<Ref<number>>
  /** After one tooltip closes, others open instantly for this long (ms). */
  skipDelay: Readonly<Ref<number>>
}
export const TIMING_KEY: InjectionKey<TooltipTiming> = Symbol('beui-tooltip-timing')

/** What `TooltipContent` registers with its `Tooltip` when the tooltip is composed from parts. */
export interface TooltipPart {
  props: { side?: TooltipSide; align?: TooltipAlign; sideOffset?: number; arrow?: boolean; anchorPoint?: TooltipPoint; class?: unknown }
  slots: { default?: () => unknown }
}
export interface TooltipParts {
  open: Readonly<Ref<boolean>>
  register: (part: TooltipPart) => void
  unregister: (part: TooltipPart) => void
}
export const PARTS_KEY: InjectionKey<TooltipParts> = Symbol('beui-tooltip-parts')

/* ---- grace corridor (ported from components/motion/tooltip/grace.ts) ------- */
type Point = { x: number; y: number }
type Box = { left: number; top: number; right: number; bottom: number }

/**
 * The corridor a pointer may cross between the trigger and the open tooltip
 * without closing it: the convex hull of where it left and the box it is
 * heading for. A fixed timeout either cuts a slow diagonal move short or keeps
 * the label alive after the pointer has plainly gone elsewhere.
 */
export function graceArea(exit: Point, target: Box): Point[] {
  const pad = 5
  return hull([
    { x: exit.x - pad, y: exit.y - pad }, { x: exit.x + pad, y: exit.y - pad },
    { x: exit.x - pad, y: exit.y + pad }, { x: exit.x + pad, y: exit.y + pad },
    { x: target.left, y: target.top }, { x: target.right, y: target.top },
    { x: target.right, y: target.bottom }, { x: target.left, y: target.bottom },
  ])
}
export function inBox(point: Point, box: Box) {
  return point.x >= box.left && point.x <= box.right && point.y >= box.top && point.y <= box.bottom
}
export function inPolygon(point: Point, polygon: Point[]) {
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i]
    const b = polygon[j]
    if (a.y > point.y !== b.y > point.y && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) inside = !inside
  }
  return inside
}
function hull(points: Point[]) {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y)
  const cross = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)
  const lower: Point[] = []
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop()
    lower.push(p)
  }
  const upper: Point[] = []
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i]
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop()
    upper.push(p)
  }
  lower.pop()
  upper.pop()
  return lower.concat(upper)
}

/**
 * How the user last reached for the page. A focus a mouse press caused is not a
 * request to read the label; a focus that followed a key is the only way a
 * keyboard user sees it at all.
 */
let modality: 'keyboard' | 'pointer' = 'keyboard'
let listening = false
export function watchModality() {
  if (listening || typeof window === 'undefined') return
  listening = true
  window.addEventListener('keydown', () => { modality = 'keyboard' }, true)
  window.addEventListener('pointerdown', () => { modality = 'pointer' }, true)
}
export function focusFromKeyboard() { return modality === 'keyboard' }

/* ---- placement (offset + flip + shift + arrow, the floating-ui subset the tooltip used) */
export interface PlacementInput {
  /** Reference box in viewport coordinates (zero size for a cursor point). */
  reference: { left: number; top: number; width: number; height: number }
  floating: { width: number; height: number }
  side: TooltipSide
  align: TooltipAlign
  offset: number
  viewport: { width: number; height: number }
  padding?: number
  /** Arrow box size, when there is an arrow to place. */
  arrow?: number
}
export interface PlacementResult { x: number; y: number; side: TooltipSide; arrowX?: number; arrowY?: number }

const OPPOSITE: Record<TooltipSide, TooltipSide> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' }

function coordsFor(input: PlacementInput, side: TooltipSide) {
  const { reference: r, floating: f, align, offset } = input
  const vertical = side === 'top' || side === 'bottom'
  let x: number
  let y: number
  if (vertical) {
    x = align === 'start' ? r.left : align === 'end' ? r.left + r.width - f.width : r.left + r.width / 2 - f.width / 2
    y = side === 'top' ? r.top - f.height - offset : r.top + r.height + offset
  } else {
    y = align === 'start' ? r.top : align === 'end' ? r.top + r.height - f.height : r.top + r.height / 2 - f.height / 2
    x = side === 'left' ? r.left - f.width - offset : r.left + r.width + offset
  }
  return { x, y }
}
function overflowOn(input: PlacementInput, side: TooltipSide, c: { x: number; y: number }) {
  const pad = input.padding ?? 8
  const { floating: f, viewport: v } = input
  if (side === 'top') return pad - c.y
  if (side === 'bottom') return c.y + f.height - (v.height - pad)
  if (side === 'left') return pad - c.x
  return c.x + f.width - (v.width - pad)
}

export function computePlacement(input: PlacementInput): PlacementResult {
  const pad = input.padding ?? 8
  let side = input.side
  let c = coordsFor(input, side)
  const first = overflowOn(input, side, c)
  if (first > 0) {
    const flipped = OPPOSITE[side]
    const fc = coordsFor(input, flipped)
    if (overflowOn(input, flipped, fc) < first) { side = flipped; c = fc }
  }
  const vertical = side === 'top' || side === 'bottom'
  const { floating: f, viewport: v, reference: r } = input
  let { x, y } = c
  // Shift along the cross axis so the surface stays inside the viewport.
  if (vertical) x = Math.max(pad, Math.min(x, v.width - f.width - pad))
  else y = Math.max(pad, Math.min(y, v.height - f.height - pad))
  const result: PlacementResult = { x, y, side }
  if (input.arrow) {
    const size = input.arrow
    // floating-ui's arrow middleware: a padding too large to keep the arrow
    // centred shrinks to fit, so a short pill still gets a centred arrow.
    const length = vertical ? f.width : f.height
    const arrowPad = Math.min(10, length / 2 - size / 2 - 1)
    const center = vertical ? r.left + r.width / 2 - x - size / 2 : r.top + r.height / 2 - y - size / 2
    const offset = Math.max(arrowPad, Math.min(center, length - size - arrowPad))
    if (vertical) result.arrowX = offset
    else result.arrowY = offset
  }
  return result
}

/* ---- arrow geometry (ported from components/motion/tooltip/use-position.ts) ---- */

/** The arrow element's box, which the placement centres along the edge. */
export const ARROW_SIZE = 12
/** How far the tip reaches past the border's inner edge. */
const ARROW_REACH = 6

/** `top` painted over `bottom`, as one opaque colour. Falls back to `top`. */
export function blend(top: string, bottom: string) {
  const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  if (!context) return top
  context.fillStyle = bottom
  context.fillRect(0, 0, 1, 1)
  context.fillStyle = top
  context.fillRect(0, 0, 1, 1)
  const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data
  // A see-through background has nothing solid to blend onto.
  return a === 255 ? `rgb(${r}, ${g}, ${b})` : top
}

/**
 * How far a rounded edge has curved in from its straight line at `position`
 * along an edge of `length`, with corners of `radius`. Zero on the straight
 * stretch between the corners.
 */
function curveDepth(position: number, length: number, radius: number) {
  const offset = position < radius ? radius - position : position > length - radius ? position - (length - radius) : 0
  if (offset <= 0) return 0
  return radius - Math.sqrt(Math.max(radius * radius - offset * offset, 0))
}

/**
 * The arrow's two paths, in the surface's border-box coordinates. Each 45°
 * side runs from the tip until it meets the middle of the surface's border,
 * wherever that is: on a straight stretch, or partway round a pill's curved
 * end. The stroke covers only those two sides, so the border flows straight
 * into them. The fill closes a little inside the surface, hiding the stretch
 * of border the arrow sits on.
 */
export function arrowShape({ side, center, width, height, radius, border }: {
  side: TooltipSide; center: number; width: number; height: number; radius: number; border: number
}) {
  const vertical = side === 'top' || side === 'bottom'
  const length = vertical ? width : height
  // Work on one edge: `depth` runs inward from the edge's outer line, `along` runs down it.
  const tip = { depth: border - ARROW_REACH, along: center }
  // The border's centre line: the stroke meets it there, so the two line up.
  const line = border / 2
  // Both sides follow the same rule, so an arrow a pixel off-centre stays symmetric.
  const curved = curveDepth(center - ARROW_SIZE / 2, length, radius) > 0 || curveDepth(center + ARROW_SIZE / 2, length, radius) > 0
  const meet = (direction: -1 | 1) => {
    // On a straight stretch the 45° side meets the border directly.
    if (!curved) {
      for (let t = 0; t <= ARROW_SIZE; t += 0.05) {
        const along = center + direction * t
        const depth = tip.depth + t
        if (depth >= line) return { depth, along }
      }
    }
    // On a pill's round end a 45° side passes outside the curve, or meets it
    // at a kink. Run the side tangent to the curve instead, so the border
    // flows into it without a corner.
    const curve = radius - line
    const centre = { depth: radius, along: direction < 0 ? radius : length - radius }
    const dx = tip.depth - centre.depth
    const dy = tip.along - centre.along
    const distance = Math.hypot(dx, dy)
    if (distance <= curve) return { depth: line, along: center + direction * ARROW_REACH }
    const base = Math.atan2(dy, dx)
    const spread = Math.acos(curve / distance)
    const [a, b] = [base + spread, base - spread].map(angle => ({
      depth: centre.depth + curve * Math.cos(angle),
      along: centre.along + curve * Math.sin(angle),
    })) as [{ depth: number; along: number }, { depth: number; along: number }]
    // The tangent on this side of the tip.
    return direction < 0 ? (a.along < b.along ? a : b) : (a.along > b.along ? a : b)
  }
  const start = meet(-1)
  const end = meet(1)
  const inside = Math.max(start.depth, end.depth) + border + 1
  const point = ({ depth, along }: { depth: number; along: number }) => {
    const [x, y] = side === 'right' ? [depth, along] : side === 'left' ? [width - depth, along] : side === 'bottom' ? [along, depth] : [along, height - depth]
    return `${x.toFixed(2)} ${y.toFixed(2)}`
  }
  return {
    fill: `M${point(tip)}L${point(start)}L${point({ depth: inside, along: start.along })}L${point({ depth: inside, along: end.along })}L${point(end)}Z`,
    stroke: `M${point(start)}L${point(tip)}L${point(end)}`,
  }
}
