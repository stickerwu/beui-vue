import { cubicBezier } from 'motion-v'

/** Geometry, timing and easing for LiquidActionMenu, ported from the upstream React block. */

export type Box = { x: number, y: number, w: number, h: number }
export type Geometry = { width: number, height: number, trigger: Box, items: Box[] }

// Each drop's progress runs linearly in time; the phases below carry their own
// easing. Closing plays the same path backwards, wobble and bounce included.
export const DURATION = 0.65
// Drops pinch off one at a time, farthest first, this many seconds apart.
export const STAGGER = 0.05
// Blur and alpha cut of the goo. At rest the gap stays clear of bridges.
export const GOO_BLUR = 5
export const GOO_MATRIX = '1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -9'
// While drops move the goo thickens to this blur, then eases back as they settle.
export const GOO_BLUR_ACTIVE = 7.5
// The trigger swells by this share while a drop tears off it or is swallowed back.
const SWELL = 0.1
const NECK = 0.35
// A drop is a small capsule, this share of the trigger's width and height.
const DROP_W = 0.42
const DROP_H = 0.62
const RISE = 0.36
const SPREAD = 0.32
const SPREAD_END = 0.53
// Elastic landing: px past the row, then the jelly wobble of the pill.
const BOUNCE = 7
const BOUNCE_AT = [0.29, 0.52] as const
const JELLY = 0.17
const JELLY_SWINGS = 1.5
const JELLY_FROM = 0.5
export const JELLY_SQUASH = 0.7
export const JELLY_PRESS = { type: 'spring', stiffness: 650, damping: 13, mass: 0.6 } as const
const STRETCH = 9
const LAND = 3
// Pill reveal, as shares of progress: outline, then icon, then label.
export const REVEAL = 0.51
export const SURFACE_IN = 0.58
export const SURFACE_RANGE = [REVEAL, SURFACE_IN] as const
export const ICON_IN = [0.53, 0.65] as const
export const LABEL_IN = [0.56, 0.7] as const
const CONTENT_BLUR = 4

export const clamp01 = (value: number) => Math.min(1, Math.max(0, value))
const easeOutCubic = (value: number) => 1 - (1 - value) ** 3

// The rise is held back at first, as if surface tension keeps the drop on a
// neck, then it snaps free and glides to a stop.
const RISE_EASE = cubicBezier(0.5, 0, 0.15, 1)

/** Share of `[from, to]` that `p` has covered, clamped to 0..1. */
export function ramp(p: number, [from, to]: readonly [number, number]) {
  return clamp01((p - from) / (to - from))
}

/** A blur that clears over `[from, to]` and is dropped at the end, so text renders crisp. */
export function blurBetween(p: number, range: readonly [number, number]) {
  const k = ramp(p, range)
  return k >= 1 ? 'none' : `blur(${((1 - k) * CONTENT_BLUR).toFixed(2)}px)`
}

export function measure(root: HTMLElement, trigger: HTMLElement, rows: readonly (HTMLElement | null | undefined)[]): Geometry {
  const box = (el: HTMLElement): Box => ({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight })
  return {
    width: root.offsetWidth,
    height: root.offsetHeight,
    trigger: box(trigger),
    items: rows.map(row => (row ? box(row) : { x: 0, y: 0, w: 0, h: 0 })),
  }
}

export function sameGeometry(a: Geometry | null, b: Geometry) {
  return a !== null && JSON.stringify(a) === JSON.stringify(b)
}

/** How far a drop has risen (0 to 1) and spread into its pill (0 to 1) at progress `p`. */
export function phases(p: number) {
  return { rise: RISE_EASE(clamp01(p / RISE)), spread: easeOutCubic(clamp01((p - SPREAD) / (SPREAD_END - SPREAD))) }
}

/** Px past its row the drop has bounced at progress `p`. */
function bounceAt(p: number) {
  return BOUNCE * Math.sin(Math.PI * clamp01((p - BOUNCE_AT[0]) / (BOUNCE_AT[1] - BOUNCE_AT[0])))
}

/** The pill's jelly at `p`: positive is wider and flatter, negative narrower and taller, exactly 0 at rest. */
export function jellyAt(p: number) {
  const x = clamp01((p - JELLY_FROM) / (1 - JELLY_FROM))
  return JELLY * Math.sin(2 * JELLY_SWINGS * Math.PI * x) * (1 - x) ** 1.6
}

/** Rise speed at progress `p`, 0 at rest and 1 at its fastest. */
function riseSpeed(p: number) {
  const x = clamp01(p / RISE)
  const slope = (RISE_EASE(Math.min(1, x + 0.02)) - RISE_EASE(Math.max(0, x - 0.02))) / 0.04
  return clamp01(slope / 2.4)
}

/** The drop's outline at progress `p`, as a clip on a layer that covers the root. */
export function clipFor(geo: Geometry, target: Box, p: number) {
  const t = geo.trigger
  const { rise, spread } = phases(p)
  const fromX = t.x + t.w / 2
  const fromY = t.y + t.h / 2
  const toY = target.y + target.h / 2
  // Up the trigger's own axis first (a little past its row and back), then across into the pill's place.
  const cx = fromX + (target.x + target.w / 2 - fromX) * spread
  const cy = fromY + (toY - fromY) * rise + Math.sign(toY - fromY) * bounceAt(p)
  const jelly = jellyAt(p)
  const dropW = t.w * DROP_W
  const dropH = t.h * DROP_H
  // Long and thin while fast, round as it slows, a little flat as it lands.
  const stretch = STRETCH * riseSpeed(p) * (1 - spread)
  const land = LAND * Math.sin(Math.PI * clamp01((p - (RISE - 0.1)) / 0.22)) * (1 - spread)
  const w = (dropW + (target.w - dropW) * spread - stretch * 0.3 + land) * (1 + jelly)
  const h = (dropH + (target.h - dropH) * spread + stretch - land) * (1 - jelly * JELLY_SQUASH)
  const r = Math.min(w, h) / 2
  const top = cy - h / 2
  const left = cx - w / 2
  return `inset(${top}px ${geo.width - left - w}px ${geo.height - top - h}px ${left}px round ${r}px)`
}

/** Inline style of one drop in the goo layer at progress `p`. */
export function blobStyleAt(geo: Geometry, target: Box, p: number) {
  // The drop takes the pill's colour as it spreads, done by REVEAL.
  const tint = clamp01(phases(p).spread / phases(REVEAL).spread)
  return {
    clipPath: clipFor(geo, target, p),
    backgroundColor: `color-mix(in oklab, var(--beui-background) ${(tint * 100).toFixed(1)}%, var(--beui-primary))`,
    // Once landed the pill covers it; hidden, it cannot tint the pill's border.
    visibility: p >= 0.999 ? 'hidden' : '',
  }
}

/** Goo blur and trigger swell for the drops' current progress values. */
export function gooAt(values: readonly number[]) {
  let moving = 0
  let leaving = 0
  for (const p of values) {
    moving = Math.max(moving, Math.sin(Math.PI * clamp01(p)))
    const { rise } = phases(p)
    if (p > 0.001 && rise < NECK) leaving = Math.max(leaving, Math.sin((Math.PI * rise) / NECK))
  }
  return { blur: GOO_BLUR + (GOO_BLUR_ACTIVE - GOO_BLUR) * moving, scale: 1 + SWELL * leaving }
}
