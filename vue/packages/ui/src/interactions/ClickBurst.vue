<script lang="ts">
// Green, amber, sky and the theme's primary colour.
const COLORS = ['#10b981', '#f59e0b', '#38bdf8', 'var(--beui-primary)']
</script>

<script setup lang="ts">
/**
 * Wraps any clickable element and throws a small burst of stars and dots from the point you click: a
 * moment of delight on a check, a like or a save. The child keeps its own behaviour; the burst is
 * drawn on top, takes no pointer events and is hidden from assistive technology. Nothing is drawn
 * with reduced motion.
 */
import { motion } from 'motion-v'
import { onBeforeUnmount, shallowRef, useAttrs } from 'vue'
import { easeOut } from '../core/motion'
import { useReducedMotion } from '../core/reduced-motion'
import { passClick, withoutClick } from './click-attrs'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
  /** Whether a click bursts right now, e.g. only when a task is being checked, not unchecked. Default: true */
  enabled?: boolean
  /** Where the burst starts: the click point, or the wrapper's centre. Keyboard clicks always use the centre. Default: "pointer" */
  origin?: 'pointer' | 'center'
  /** How many pieces fly out. Default: 12 */
  count?: number
  /** How far the pieces fly, in px. Default: 34 */
  spread?: number
  /** Piece colours, any CSS colour. Default: green, amber, sky and the theme's primary colour */
  colors?: string[]
}>(), { enabled: true, origin: 'pointer', count: 12, spread: 34, colors: () => COLORS })
defineSlots<{
  /** The element to burst from: a checkbox, a button, a card. Its own clicks still work. */
  default(): unknown
}>()

interface Piece { id: number, x: number, y: number, star: boolean, size: number, spin: number, color: string, delay: number }
interface Burst { id: number, x: number, y: number, pieces: Piece[] }

// Out fast and fading as they slow: a pop, not a drift.
const FLY = { duration: 0.6, ease: easeOut } as const
// A burst is removed once its slowest piece has finished.
const LIFETIME_MS = 760
// A four-point star with concave sides, drawn in a 24 box.
const STAR = 'M12 0C12.6 7.4 16.6 11.4 24 12C16.6 12.6 12.6 16.6 12 24C11.4 16.6 7.4 12.6 0 12C7.4 11.4 11.4 7.4 12 0Z'

const reduce = useReducedMotion()
const attrs = useAttrs()
const bursts = shallowRef<Burst[]>([])
const timers = new Map<number, ReturnType<typeof setTimeout>>()
let nextId = 0

onBeforeUnmount(() => {
  for (const timer of timers.values()) clearTimeout(timer)
  timers.clear()
})

function makePieces(): Piece[] {
  return Array.from({ length: props.count }, (_, index) => {
    // Even angles with a little jitter, so the burst is round but not mechanical.
    const angle = (index / props.count) * Math.PI * 2 + (Math.random() - 0.5) * 0.5
    const distance = props.spread * (0.55 + Math.random() * 0.55)
    const star = index % 3 !== 2
    return {
      id: index,
      x: Math.cos(angle) * distance,
      y: Math.sin(angle) * distance,
      star,
      size: star ? 7 + Math.random() * 4 : 3 + Math.random() * 1.5,
      spin: (Math.random() - 0.5) * 160,
      color: props.colors[index % props.colors.length] ?? COLORS[0],
      delay: Math.random() * 0.06,
    }
  })
}

function fire(event: MouseEvent) {
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  // A click from the keyboard has no pointer position (detail 0).
  const fromPointer = props.origin === 'pointer' && event.detail > 0
  const x = fromPointer ? event.clientX - box.left : box.width / 2
  const y = fromPointer ? event.clientY - box.top : box.height / 2
  const id = nextId++
  bursts.value = [...bursts.value, { id, x, y, pieces: makePieces() }]
  timers.set(id, setTimeout(() => {
    timers.delete(id)
    bursts.value = bursts.value.filter(burst => burst.id !== id)
  }, LIFETIME_MS))
}

// The child's own handler may flip what `enabled` depends on (ticking a task turns bursts off), and
// Vue can re-render between two listeners of one click. Read `enabled` as the click arrives, before
// the child handles it, so a click bursts for the state it was made in, as it does in React.
let armed: { event: Event, enabled: boolean } | null = null
function arm(event: MouseEvent) {
  armed = { event, enabled: props.enabled }
}

// A listener on the wrapper runs first and may veto the burst with `preventDefault()`.
function onClick(event: MouseEvent) {
  const enabled = armed?.event === event ? armed.enabled : props.enabled
  armed = null
  if (passClick(event, attrs.onClick) && enabled && !reduce.value) fire(event)
}
</script>

<template>
  <!-- Listens to clicks that bubble from the interactive child; it is not a control itself. -->
  <span v-bind="withoutClick($attrs)" class="be-burst" @click.capture="arm" @click="onClick">
    <slot />
    <span aria-hidden="true" class="be-burst-layer">
      <span v-for="burst in bursts" :key="burst.id" class="be-burst-origin" :style="{ left: `${burst.x}px`, top: `${burst.y}px` }">
        <motion.span
          v-for="piece in burst.pieces"
          :key="piece.id"
          class="be-burst-piece"
          :style="{ width: `${piece.size}px`, height: `${piece.size}px`, left: `${-piece.size / 2}px`, top: `${-piece.size / 2}px`, color: piece.color }"
          :initial="{ x: 0, y: 0, scale: 0.4, opacity: 0, rotate: 0 }"
          :animate="{ x: piece.x, y: piece.y, scale: [0.4, 1, 0.5], opacity: [0, 1, 0], rotate: piece.spin }"
          :transition="{ ...FLY, delay: piece.delay }"
        >
          <svg v-if="piece.star" aria-hidden="true" viewBox="0 0 24 24" class="be-burst-star" fill="currentColor"><path :d="STAR" /></svg>
          <span v-else class="be-burst-dot" />
        </motion.span>
      </span>
    </span>
  </span>
</template>

<style scoped>
.be-burst { position: relative; display: inline-flex; }
.be-burst-layer { position: absolute; inset: 0; overflow: visible; pointer-events: none; }
.be-burst-origin { position: absolute; }
.be-burst-piece { position: absolute; }
.be-burst-star { width: 100%; height: 100%; }
.be-burst-dot { display: block; width: 100%; height: 100%; border-radius: 9999px; background: currentColor; }
</style>
