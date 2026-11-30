/**
 * Displacement maps and gradient helpers for `WaveReveal`, ported from
 * `components/motion/wave-reveal.tsx`. The maps are drawn once per page into a
 * canvas and cached as data URLs; on the server they return null.
 */

export const DEFAULT_COLORS = ['#ffc915', '#7ec4ff', '#eb64a0', '#ffb07a', '#7fd9ee']

/** Where the front sits in the lens map, as a share of its radius. */
export const LENS_FRONT = 0.8
export const NOISE_PERIOD = 1024
export const NOISE_SPAN = 2048

export const clamp01 = (value: number) => Math.min(1, Math.max(0, value))
export function smooth(edge0: number, edge1: number, value: number) {
  const x = clamp01((value - edge0) / (edge1 - edge0))
  return x * x * (3 - 2 * x)
}

/**
 * The swell as a displacement map: red and green carry the inward direction,
 * scaled by a bump centred on the front (at LENS_FRONT of the radius), narrow
 * ahead of it and wider behind. The filter stretches it over the wave's
 * ellipse every frame.
 */
let lensMap: string | null = null
export function getLensMap() {
  if (lensMap || typeof document === 'undefined') return lensMap
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const image = ctx.createImageData(size, size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = ((x + 0.5) / size) * 2 - 1
      const ny = ((y + 0.5) / size) * 2 - 1
      const d = Math.hypot(nx, ny)
      const u = (d - LENS_FRONT) / (d > LENS_FRONT ? 0.07 : 0.17)
      const lift = d < 1 ? Math.exp(-u * u) : 0
      const ux = d > 0 ? nx / d : 0
      const uy = d > 0 ? ny / d : 0
      const i = (y * size + x) * 4
      image.data[i] = 128 - 127 * ux * lift
      image.data[i + 1] = 128 - 127 * uy * lift
      image.data[i + 2] = 128
      image.data[i + 3] = 255
    }
  }
  ctx.putImageData(image, 0, 0)
  lensMap = canvas.toDataURL()
  return lensMap
}

/**
 * Slow, smooth noise that tiles every NOISE_PERIOD px, as a displacement map.
 * Sliding it under the colour makes the front ripple the way a real wave's
 * crest does instead of staying a perfect ellipse.
 */
let noiseMap: string | null = null
export function getNoiseMap() {
  if (noiseMap || typeof document === 'undefined') return noiseMap
  const size = NOISE_SPAN / 8
  const period = NOISE_PERIOD / 8
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const image = ctx.createImageData(size, size)
  const turn = (Math.PI * 2) / period
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const r = 0.6 * Math.sin(turn * (x + y) + 1.3) + 0.4 * Math.sin(turn * (2 * x - y) + 4.1)
      const g = 0.6 * Math.sin(turn * (x - y) + 2.2) + 0.4 * Math.sin(turn * (x + 2 * y) + 0.7)
      const i = (y * size + x) * 4
      image.data[i] = 128 + 127 * r
      image.data[i + 1] = 128 + 127 * g
      image.data[i + 2] = 128
      image.data[i + 3] = 255
    }
  }
  ctx.putImageData(image, 0, 0)
  noiseMap = canvas.toDataURL()
  return noiseMap
}

/** The palette as gradient stops that wrap seamlessly, repeated `times` over. */
export function loop(colors: readonly string[], times = 1) {
  const list = colors.length > 0 ? colors : DEFAULT_COLORS
  return [...Array.from({ length: times }, () => list).flat(), list[0]].join(', ')
}

/** A radial gradient on the wave's ellipse; stops are px from the front, + ahead. */
export function ellipseGradient(rx: number, ry: number, ox: number, oy: number, ax: number, stops: [number, string][]) {
  const list = stops.map(([offset, color]) => `${color} ${(rx + offset * ax).toFixed(1)}px`).join(', ')
  return `radial-gradient(${rx.toFixed(1)}px ${ry.toFixed(1)}px at ${ox.toFixed(1)}px ${oy.toFixed(1)}px, ${list})`
}

/** Black at `alpha`, for mask stops. */
export const alpha = (value: number) => `rgb(0 0 0 / ${value})`
