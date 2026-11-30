<script lang="ts">
export type WaveRevealType = 'vertical' | 'horizontal' | 'center'
</script>

<script setup lang="ts">
/**
 * Carries one screen into the next with a colourful wave: the card pulls toward the pressed
 * button, a wave leaves from it and bends the screen as it passes, and its colour lingers on
 * the edges. Port of `components/motion/wave-reveal.tsx`.
 *
 * One clock (`t`, seconds since the run began: gather, travel, linger) drives every mask,
 * the SVG lens filter and the canvas sparks, written straight to the DOM each frame.
 */
import { animate, cubicBezier, motion, useMotionValue, type AnimationPlaybackControls } from 'motion-v'
import { computed, onBeforeUnmount, onMounted, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { easeOut, pressSpring } from '../core/motion'
import { elementOf, focusFirstIn } from '../core/focusable'
import { useReducedMotion } from '../core/reduced-motion'
import {
  alpha as a, clamp01, DEFAULT_COLORS, ellipseGradient, getLensMap, getNoiseMap, LENS_FRONT, loop, NOISE_PERIOD, NOISE_SPAN, smooth,
} from './wave-maps'

const {
  revealed, type = 'vertical', sourceRef = null, duration = 1.6, colors = DEFAULT_COLORS, distortion = 26,
} = defineProps<{
  /** Which screen shows. Flip it to play the wave; flipping it back plays the wave again toward the first screen. */
  revealed: boolean
  /** Shape of the wave front: a wide arc that travels up or down, a tall arc that travels sideways, or a ring from the centre. Default: "vertical" */
  type?: WaveRevealType
  /** Element the wave leaves from, such as the confirm button. Without it the wave leaves from the last press inside, else from the bottom edge, the left edge or the centre. */
  sourceRef?: HTMLElement | { $el?: unknown } | null
  /** Time the wave takes to cross the screen, in seconds. A short gather before it and the fading edge glow after it add about 1.3s. Default: 1.6 */
  duration?: number
  /** Colours of the wave and the glow it leaves on the edges, any CSS colour. Default: amber, sky, pink, peach and cyan */
  colors?: string[]
  /** How far the wave swells the screen under it, in px. 0 turns the swell off. Default: 26 */
  distortion?: number
}>()
const emit = defineEmits<{
  /** Called when a wave finishes, with the `revealed` value it carried in. */
  revealComplete: [revealed: boolean]
}>()
defineSlots<{
  /** The first screen, shown while `revealed` is false. */
  default?(): unknown
  /** The screen the wave carries in when `revealed` turns true. */
  revealedContent?(): unknown
}>()

/** Tints laid over the palette just ahead of the front and deep in its tail. */
const AHEAD = 'rgb(255 122 182 / 0.55)'
const BEHIND = 'rgb(90 190 255 / 0.5)'
/** Anticipation: the screen pulls toward the source and gathers light there. */
const GATHER_S = 0.42
/** How long the edge glow stays after the front has left, fading out. */
const LINGER_S = 0.9
const REDUCED_S = 0.2
/** How far the screen pulls in toward the source while it gathers. */
const PULL = 0.962
/** Width of the soft seam between the two screens, in px. */
const SEAM = 24
/** Colour reaching ahead of the front, in px. */
const LEAD = 110
/** Colour trailing behind the front, in px. */
const TAIL = 280
/** Extra travel past the farthest corner so the colour fully leaves. */
const OVERSHOOT = 140
/** Width of the glow the wave leaves on the edges, in px. */
const RIM = 18
/** How much wider (vertical) or taller (horizontal) the arc is than it is deep. */
const ARC = 1.45
/** Backdrop blur under the front, in px. */
const BLUR = 8
const DOTS = 26
/** Sparks thrown off the front as it travels. */
const SPARKS = 44
const SPARK_LIFE_S = 0.9
/** How far the front ripples either way, in px. */
const RIPPLE = 18
/** The colour layers reach this far past the card, so the ripple never pulls in a bare edge. */
const PAD = 24
// The front leaves briskly and eases as it reaches the far edge, like a wave spreading from a
// touch. easeOut reaches the edge too soon for a sweep this long; easeInOut stalls at the start.
const WAVE_EASE = cubicBezier(0.3, 0.1, 0.3, 1)

type Run = { id: number, target: boolean }
type Dot = { angle: number, reach: number, delay: number, size: number, color: string }
type Spark = { at: number, angle: number, drift: number, size: number, color: string }

const reduce = useReducedMotion()
const filterId = `wave-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`

// `shown` is the settled screen; a run carries the other one in on top.
const shown = shallowRef(revealed)
const run = shallowRef<Run | null>(null)
const target = computed(() => run.value ? run.value.target : shown.value)
// Whether focus sat in the outgoing screen when the run began, read before the DOM turns it inert.
let handFocus = false

const layers: (HTMLElement | null)[] = [null, null]
const stage = useTemplateRef<HTMLElement>('stage')
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
const lensImage = useTemplateRef<SVGFEImageElement>('lensImage')
const noiseImage = useTemplateRef<SVGFEImageElement>('noiseImage')
const displace: (SVGFEDisplacementMapElement | null)[] = [null, null, null]
const blurEl = useTemplateRef<HTMLElement>('blurEl')
const bandEl = useTemplateRef<HTMLElement>('bandEl')
const coreEl = useTemplateRef<HTMLElement>('coreEl')
const rimEl = useTemplateRef<HTMLElement>('rimEl')
const hairEl = useTemplateRef<HTMLElement>('hairEl')
const gatherEl = useTemplateRef<HTMLElement>('gatherEl')
let press: { x: number, y: number, at: number } | null = null
let dots: Dot[] = []
let sparks: Spark[] = []

const map = shallowRef<string | null>(null)
const noise = shallowRef<string | null>(null)
onMounted(() => {
  map.value = getLensMap()
  noise.value = getNoiseMap()
})

// Geometry of the current run, in px from the stage's top-left corner.
const geo = { ox: 0, oy: 0, ax: ARC, ay: 1, reach: 1, travel: duration }
const scale = useMotionValue(1)
const origin = shallowRef('0px 0px')
const distort = computed(() => !reduce.value && distortion > 0 && map.value !== null && run.value !== null)
const wave = computed(() => run.value !== null && !reduce.value)
function setMask(el: HTMLElement | null, value: string) {
  if (!el) return
  el.style.maskImage = value
  el.style.setProperty('-webkit-mask-image', value)
}

/** Writes every layer of the wave for `time` seconds into the run. */
function paint(time: number) {
  const { ox, oy, ax, ay, reach, travel } = geo
  const progress = clamp01((time - GATHER_S) / travel)
  const radius = Math.max(0.5, WAVE_EASE(progress) * reach)
  const rx = radius * ax
  const ry = radius * ay
  const released = smooth(GATHER_S, GATHER_S + 0.14, time)
  const bandOpacity = released * (1 - smooth(0.62, 1, progress))
  // The core only lights once the front has room, so the first frames are not a white disc.
  const coreOpacity = bandOpacity * smooth(24, 110, radius)
  const energy = released * (1 - smooth(0.45, 1, progress))
  const rimOpacity = released * (1 - smooth(0, LINGER_S, time - GATHER_S - travel))
  const shape = (stops: [number, string][], pad = 0) => ellipseGradient(rx, ry, ox + pad, oy + pad, ax, stops)

  const incoming = run.value?.target ? 1 : 0
  setMask(layers[incoming], shape([[-SEAM, '#000'], [0, 'transparent']]))
  setMask(layers[1 - incoming], shape([[-SEAM, 'transparent'], [0, '#000']]))

  if (blurEl.value) {
    setMask(blurEl.value, shape([[-320, a(0)], [-230, a(0.2)], [-110, a(0.7)], [0, a(1)], [40, a(0.55)], [95, a(0)]]))
    blurEl.value.style.opacity = String(bandOpacity)
  }
  if (bandEl.value) {
    const palette = loop(colors)
    const tints = shape([[-160, 'transparent'], [-84, BEHIND], [-24, 'transparent'], [8, 'transparent'], [32, AHEAD], [84, 'transparent']], PAD)
    // The colour flows along the front as it travels.
    const flow = ((time * 9) % 100).toFixed(2)
    bandEl.value.style.background = type === 'center'
      ? `${tints}, conic-gradient(from ${(time * 40).toFixed(1)}deg at ${(ox + PAD).toFixed(1)}px ${(oy + PAD).toFixed(1)}px, ${palette})`
      : `${tints}, linear-gradient(${type === 'vertical' ? '90deg' : '180deg'}, ${loop(colors, 2)}) ${type === 'vertical' ? `${flow}% 0 / 200% 100%` : `0 ${flow}% / 100% 200%`}`
    // The colour is strongest toward the card's edges and lighter over its middle, so the content stays readable through the wave.
    setMask(bandEl.value, `${shape([[-TAIL, a(0)], [-TAIL * 0.72, a(0.14)], [-TAIL * 0.42, a(0.45)], [-TAIL * 0.14, a(0.84)], [0, a(0.97)], [LEAD * 0.22, a(0.6)], [LEAD * 0.58, a(0.2)], [LEAD, a(0)]], PAD)}, radial-gradient(closest-side at 50% 50%, ${a(0.62)} 35%, #000 100%)`)
    bandEl.value.style.opacity = String(bandOpacity)
  }
  if (coreEl.value) {
    setMask(coreEl.value, shape([[-36, a(0)], [-10, a(0.55)], [2, a(0.8)], [14, a(0)]], PAD))
    coreEl.value.style.opacity = String(coreOpacity)
  }
  const reached = shape([[LEAD * 0.25, '#000'], [LEAD * 0.7, 'transparent']])
  const rimFill = `conic-gradient(from ${(time * 55).toFixed(1)}deg at 50% 50%, ${loop(colors)})`
  if (rimEl.value) {
    rimEl.value.style.background = rimFill
    // Uneven rim: lumps of thickness that drift around the edge.
    const lumps = `conic-gradient(from ${(-time * 25).toFixed(1)}deg at 50% 50%, ${a(0.35)}, #000 10%, ${a(0.5)} 24%, #000 41%, ${a(0.3)} 57%, #000 73%, ${a(0.55)} 86%, ${a(0.35)})`
    const edge = (to: string) => `linear-gradient(to ${to}, #000, ${a(0.45)} ${RIM * 0.45}px, transparent ${RIM}px, transparent calc(100% - ${RIM}px), ${a(0.45)} calc(100% - ${RIM * 0.45}px), #000)`
    rimEl.value.style.maskImage = `${reached}, ${lumps}, ${edge('right')}, ${edge('bottom')}`
    rimEl.value.style.opacity = String(rimOpacity)
  }
  if (hairEl.value) {
    hairEl.value.style.background = `linear-gradient(rgb(255 255 255 / 0.6), rgb(255 255 255 / 0.6)), ${rimFill}`
    hairEl.value.style.maskImage = `${reached}, linear-gradient(#000, #000), linear-gradient(#000, #000)`
    hairEl.value.style.opacity = String(rimOpacity)
  }
  if (gatherEl.value) {
    gatherEl.value.style.left = `${ox}px`
    gatherEl.value.style.top = `${oy}px`
    gatherEl.value.style.opacity = String(0.55 * smooth(0, GATHER_S, time) * (1 - smooth(GATHER_S, GATHER_S + 0.3, time)))
    gatherEl.value.style.transform = `scale(${0.55 + 0.45 * smooth(0, GATHER_S, time)})`
  }

  if (distort.value) {
    const image = lensImage.value
    const width = Math.max(1, (rx * 2) / LENS_FRONT)
    const height = Math.max(1, (ry * 2) / LENS_FRONT)
    if (image) {
      image.setAttribute('x', String(ox - width / 2))
      image.setAttribute('y', String(oy - height / 2))
      image.setAttribute('width', String(width))
      image.setAttribute('height', String(height))
    }
    const strength = energy * distortion * 2
    displace.forEach((node, index) => node?.setAttribute('scale', String(strength * (0.72 + index * 0.28))))
  }
  // Slide the ripple noise slowly, so the crest moves like water.
  noiseImage.value?.setAttribute('x', String(-((time * 70) % NOISE_PERIOD)))
  noiseImage.value?.setAttribute('y', String(-((time * 40) % NOISE_PERIOD)))
  paintSparks(time)
}
function paintSparks(time: number) {
  const node = canvas.value
  const ctx = node?.getContext('2d')
  if (!node || !ctx) return
  const { ox, oy, ax, ay, reach, travel } = geo
  ctx.clearRect(0, 0, node.width, node.height)
  const dpr = node.width / Math.max(1, node.offsetWidth)
  // Sparks thrown off the front: each leaves the crest where it is at its birth, drifts a little further out and fades.
  for (const spark of sparks) {
    const age = time - spark.at
    if (age <= 0 || age >= SPARK_LIFE_S) continue
    const born = WAVE_EASE(clamp01((spark.at - GATHER_S) / travel)) * reach
    const out = born + spark.drift * (1 - Math.exp(-age * 3))
    ctx.globalAlpha = Math.sin(Math.PI * (age / SPARK_LIFE_S)) * 0.9
    ctx.fillStyle = spark.color
    ctx.beginPath()
    ctx.arc((ox + Math.cos(spark.angle) * out * ax) * dpr, (oy + Math.sin(spark.angle) * out * ay) * dpr, spark.size * dpr * (1 - (age / SPARK_LIFE_S) * 0.5), 0, Math.PI * 2)
    ctx.fill()
  }
  if (time > GATHER_S + 0.1) return
  // Light gathering at the source: dots drawn in toward it before the wave leaves.
  for (const dot of dots) {
    const k = clamp01((time - dot.delay) / (GATHER_S - dot.delay))
    if (k <= 0) continue
    const distance = dot.reach * (1 - (1 - (1 - k) ** 3))
    ctx.globalAlpha = Math.sin(Math.PI * k) * (1 - smooth(GATHER_S, GATHER_S + 0.1, time))
    ctx.fillStyle = dot.color
    ctx.beginPath()
    ctx.arc((ox + Math.cos(dot.angle) * distance * ax) * dpr, (oy + Math.sin(dot.angle) * distance * ay) * dpr, dot.size * dpr, 0, Math.PI * 2)
    ctx.fill()
  }
}

function clearLayers() {
  for (const el of layers) {
    if (!el) continue
    setMask(el, '')
    el.style.opacity = ''
  }
}

// A new `revealed` starts a run that carries the other screen in on top; flipping back mid-wave starts another.
watch(() => revealed, (next) => {
  const outgoing = layers[next ? 0 : 1]
  handFocus = Boolean(outgoing && typeof document !== 'undefined' && outgoing.contains(document.activeElement))
  run.value = { id: (run.value?.id ?? 0) + 1, target: next }
})

// After the DOM shows the run (layers re-marked inert, wave layers mounted): measure, then play.
watch([run, () => type, () => sourceRef, () => duration, reduce], (_, __, onCleanup) => {
  const current = run.value
  clearLayers()
  if (!current) return
  const host = stage.value
  if (!host) return
  const rect = host.getBoundingClientRect()
  const width = host.offsetWidth
  const height = host.offsetHeight
  const zoom = rect.width > 0 ? width / rect.width : 1

  let x = type === 'horizontal' ? 0 : width / 2
  let y = type === 'vertical' ? height : height / 2
  const source = elementOf(sourceRef)
  if (type !== 'center' && source) {
    const box = source.getBoundingClientRect()
    x = (box.left + box.width / 2 - rect.left) * zoom
    y = (box.top + box.height / 2 - rect.top) * zoom
  } else if (type !== 'center' && press && performance.now() - press.at < 1500) {
    x = (press.x - rect.left) * zoom
    y = (press.y - rect.top) * zoom
  }
  press = null

  const arcX = type === 'vertical' ? ARC : 1
  const arcY = type === 'horizontal' ? ARC : 1
  let far = 0
  for (const [cx, cy] of [[0, 0], [width, 0], [0, height], [width, height]]) far = Math.max(far, Math.hypot((cx - x) / arcX, (cy - y) / arcY))
  Object.assign(geo, { ox: x, oy: y, ax: arcX, ay: arcY, reach: far + OVERSHOOT, travel: duration })
  origin.value = `${x}px ${y}px`

  const palette = colors.length > 0 ? colors : DEFAULT_COLORS
  dots = Array.from({ length: DOTS }, (_, index) => ({
    angle: (index / DOTS) * Math.PI * 2 + Math.random() * 0.4,
    reach: 46 + Math.random() * 90,
    delay: Math.random() * GATHER_S * 0.45,
    size: 1 + Math.random(),
    color: palette[index % palette.length],
  }))
  sparks = Array.from({ length: SPARKS }, (_, index) => ({
    at: GATHER_S + Math.random() * duration * 0.7,
    angle: Math.random() * Math.PI * 2,
    drift: 14 + Math.random() * 30,
    size: 0.7 + Math.random() * 1.1,
    color: index % 3 === 0 ? '#ffffff' : palette[index % palette.length],
  }))
  if (canvas.value) {
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.value.width = Math.round(width * dpr)
    canvas.value.height = Math.round(height * dpr)
  }

  // Hand focus to the incoming screen when it was in the outgoing one.
  if (handFocus) {
    handFocus = false
    focusFirstIn(layers[current.target ? 1 : 0])
  }

  const finish = () => {
    shown.value = current.target
    if (run.value?.id === current.id) run.value = null
    emit('revealComplete', current.target)
  }

  if (reduce.value) {
    // No wave: the screens crossfade.
    const fade = (value: number) => {
      const incoming = layers[current.target ? 1 : 0]
      const outgoing = layers[current.target ? 0 : 1]
      if (incoming) incoming.style.opacity = String(1 - value)
      if (outgoing) outgoing.style.opacity = String(value)
    }
    fade(1)
    const crossfade = animate(1, 0, { duration: REDUCED_S, ease: 'linear', onUpdate: fade, onComplete: finish })
    onCleanup(() => crossfade.stop())
    return
  }

  paint(0)
  let settle: AnimationPlaybackControls | undefined
  const pull = animate(scale, PULL, { duration: GATHER_S, ease: easeOut, onComplete: () => { settle = animate(scale, 1, pressSpring) } })
  const end = GATHER_S + duration + LINGER_S
  const clock = animate(0, end, { duration: end, ease: 'linear', onUpdate: paint, onComplete: finish })
  onCleanup(() => {
    pull.stop()
    settle?.stop()
    clock.stop()
    scale.set(1)
  })
}, { flush: 'post' })

onBeforeUnmount(clearLayers)

function onPress(event: PointerEvent) {
  press = { x: event.clientX, y: event.clientY, at: performance.now() }
}
function layerRef(index: 0 | 1) {
  return (el: unknown) => { layers[index] = el instanceof HTMLElement ? el : null }
}
function displaceRef(index: number) {
  return (el: unknown) => { displace[index] = (el as SVGFEDisplacementMapElement | null) ?? null }
}
const isTarget = (index: 0 | 1) => (index === 1) === target.value
</script>

<template>
  <motion.div class="be-wave" :style="{ scale, transformOrigin: origin }" @pointerdown.capture="onPress">
    <div ref="stage" class="be-wave-stage" :style="{ filter: distort ? `url(#${filterId})` : undefined }">
      <div
        :ref="layerRef(0)" class="be-wave-layer" :class="{ 'is-hidden': !isTarget(0) && run === null }"
        :aria-hidden="isTarget(0) ? undefined : true" :inert="!isTarget(0)"
      ><slot /></div>
      <div
        :ref="layerRef(1)" class="be-wave-layer" :class="{ 'is-hidden': !isTarget(1) && run === null }"
        :aria-hidden="isTarget(1) ? undefined : true" :inert="!isTarget(1)"
      ><slot name="revealedContent" /></div>
    </div>

    <div v-if="wave" aria-hidden="true" class="be-wave-fx">
      <!-- Blur under the front, strongest at it and trailing far behind. -->
      <div ref="blurEl" class="be-wave-fill be-wave-blur" :style="{ backdropFilter: `blur(${BLUR}px)`, WebkitBackdropFilter: `blur(${BLUR}px)` }" />
      <!-- The colour, rippled by slow noise. Its own layer, so the ripple filter never becomes the backdrop root of the blur above. -->
      <div class="be-wave-ripple" :style="{ inset: `${-PAD}px`, filter: noise ? `url(#${filterId}-ripple)` : undefined }">
        <!-- A soft lead ahead, a long tail behind. -->
        <div ref="bandEl" class="be-wave-fill be-wave-band" />
        <!-- A bright core right at the front. -->
        <div ref="coreEl" class="be-wave-fill be-wave-core" />
      </div>
      <!-- The glow left on the edges, uneven and drifting, with a hairline. -->
      <div ref="rimEl" class="be-wave-fill be-wave-rim" />
      <div ref="hairEl" class="be-wave-fill be-wave-hair" />
      <!-- Light gathering at the source before the wave leaves. -->
      <div ref="gatherEl" class="be-wave-gather" :style="{ background: `radial-gradient(circle, rgb(255 255 255 / 0.9) 0%, ${colors[0] ?? DEFAULT_COLORS[0]} 22%, ${colors[2] ?? DEFAULT_COLORS[2]} 42%, transparent 70%)` }" />
      <canvas ref="canvas" class="be-wave-canvas" />
    </div>

    <svg v-if="map" aria-hidden="true" focusable="false" class="be-wave-svg">
      <filter v-if="noise" :id="`${filterId}-ripple`" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
        <feImage ref="noiseImage" :href="noise" :width="NOISE_SPAN" :height="NOISE_SPAN" preserveAspectRatio="none" result="noise" />
        <!-- Past the noise image, a still surface rather than a shift. -->
        <feFlood flood-color="rgb(128, 128, 128)" result="still" />
        <feComposite in="noise" in2="still" operator="over" result="ripple" />
        <feDisplacementMap in="SourceGraphic" in2="ripple" :scale="RIPPLE * 2" xChannelSelector="R" yChannelSelector="G" />
      </filter>
      <filter :id="filterId" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
        <feFlood flood-color="rgb(128, 128, 128)" result="flat" />
        <feImage ref="lensImage" :href="map" preserveAspectRatio="none" result="lens" />
        <feComposite in="lens" in2="flat" operator="over" result="map" />
        <feDisplacementMap
          v-for="(channel, index) in ['r', 'g', 'b']" :key="channel" :ref="displaceRef(index)"
          in="SourceGraphic" in2="map" scale="0" xChannelSelector="R" yChannelSelector="G" :result="`shift-${channel}`"
        />
        <feColorMatrix in="shift-r" values="1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0" result="only-r" />
        <feColorMatrix in="shift-g" values="0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0" result="only-g" />
        <feColorMatrix in="shift-b" values="0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0" result="only-b" />
        <feBlend in="only-r" in2="only-g" mode="screen" result="rg" />
        <feBlend in="rg" in2="only-b" mode="screen" />
      </filter>
    </svg>
  </motion.div>
</template>

<style scoped>
.be-wave { position: relative; isolation: isolate; overflow: hidden; }
.be-wave-stage { display: grid; }
.be-wave-layer { grid-area: 1 / 1; min-width: 0; }
.be-wave-layer.is-hidden { visibility: hidden; }
.be-wave-fx { pointer-events: none; position: absolute; inset: 0; border-radius: inherit; }
.be-wave-fill { position: absolute; inset: 0; }
.be-wave-ripple { position: absolute; }
.be-wave-band { mask-composite: intersect; }
.be-wave-core { background: #fff; }
.be-wave-rim { border-radius: inherit; mask-composite: intersect, intersect, add; }
.be-wave-hair { border-radius: inherit; padding: 1.5px; mask-clip: border-box, content-box, border-box; mask-composite: intersect, exclude; }
.be-wave-gather { position: absolute; width: 7rem; height: 7rem; translate: -50% -50%; border-radius: 9999px; filter: blur(10px); }
.be-wave-canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
.be-wave-svg { pointer-events: none; position: absolute; width: 0; height: 0; }
</style>
