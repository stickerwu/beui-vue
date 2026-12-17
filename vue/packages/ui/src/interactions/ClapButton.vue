<script lang="ts">
/** English defaults. Override per instance with `labels`. */
export const clapButtonMessages = {
  label: 'Clap, {count} claps',
  labelMax: 'Clap, {count} claps, limit reached',
  streak: '+{count}',
  max: '{max} max',
}
export type ClapButtonMessages = typeof clapButtonMessages
</script>

<script setup lang="ts">
/**
 * A clap button with a count. Each tap pops the hands, fans out a small burst of lines and floats a
 * +N bubble showing this streak's claps, while the total rolls up. Holding the button claps at a
 * steady rate. At the cap the hands shake instead and the bubble shows the cap.
 */
import { animate, AnimatePresence, motion } from 'motion-v'
import { computed, nextTick, onBeforeUnmount, shallowRef, useAttrs, useTemplateRef, watch } from 'vue'
import { easeOut, pressSpring } from '../core/motion'
import { useReducedMotion } from '../core/reduced-motion'
import DigitSwap from '../numeric/DigitSwap.vue'
import { popSound } from '../sounds/pop'
import { tapSound } from '../sounds/tap'
import { useSound } from '../sounds/use-sound'
import { runClick, useControlled } from './count-shared'
import { formatLabel } from './labels'

// Native pointer and click listeners are run by the component, in order, so it can tell a hold from a tap.
defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
  /** Play a pop per clap, rising with the streak, and a low tap at the cap. Default: false. */
  sound?: boolean
  /** Total claps from everyone, including the viewer's, for controlled use. */
  count?: number
  /** Total claps it starts with when uncontrolled. Default: 0 */
  defaultCount?: number
  /** Claps from this viewer, for controlled use. */
  claps?: number
  /** Claps from this viewer it starts with when uncontrolled. Default: 0 */
  defaultClaps?: number
  /** Most claps one viewer can give. At the cap a press shakes the hands instead. Default: 50 */
  maxClaps?: number
  /** Stop the button taking input, including a hold. Default: false */
  disabled?: boolean
  /** Override any built-in string, e.g. for translation. */
  labels?: Partial<ClapButtonMessages>
}>(), { count: undefined, defaultCount: 0, claps: undefined, defaultClaps: 0, maxClaps: 50, disabled: false })
const emit = defineEmits<{
  /** Called with the new total after each clap. */
  'update:count': [count: number]
  /** Called with the viewer's new clap count after each clap. */
  'update:claps': [claps: number]
}>()

// The streak bubble stays up this long after the last clap, in ms.
const STREAK_IDLE = 1000
// Holding the button starts auto-clapping after this delay, then claps at a steady rate, in ms. Long
// enough that a slow tap never repeats.
const HOLD_DELAY = 380
const HOLD_RATE = 120
// Five short lines fanning upward from the top of the hands, in degrees from straight up.
const RAYS = [-64, -32, 0, 32, 64]
// The hands' pop is a deliberate celebratory beat, a little longer than plain press feedback so
// rapid taps still read as separate claps.
const POP = { duration: 0.26, ease: easeOut }
// Each hand swings in until the fingertips smack together, then springs back out: fast in, slower
// out, like a real clap.
const SMACK = { duration: 0.24, ease: easeOut, times: [0, 0.3, 1] }
const SWING = 14
const CLOSE = 1.8
// The bubble lands with a bounce, and kicks on every clap of a streak. Looser than the shared
// springs so the overshoot reads at this size.
const BUBBLE_SPRING = { type: 'spring', stiffness: 520, damping: 15, mass: 0.6 } as const
const KICK = { duration: 0.22, ease: easeOut, times: [0, 0.35, 1] }
const SHAKE = { duration: 0.32, ease: easeOut }
const RAY = { duration: 0.36, ease: easeOut } as const
const BUBBLE_IN = { duration: 0.24, ease: easeOut } as const
const BUBBLE_OUT = { duration: 0.16, ease: easeOut } as const
const HANDS = ['left', 'right'] as const
const HANDLERS = ['onClick', 'onPointerdown', 'onPointerup', 'onPointerleave', 'onPointercancel', 'onContextmenu'] as const

type Bubble = { kind: 'streak', value: number } | { kind: 'max' }

const attrs = useAttrs()
const t = computed(() => ({ ...clapButtonMessages, ...props.labels }))
const reduce = useReducedMotion()
const soundOptions = { enabled: () => props.sound === true }
const playPop = useSound(popSound, soundOptions)
const playCap = useSound(tapSound, soundOptions)
const { value: count, set: setCount } = useControlled(() => props.count, props.defaultCount)
const { value: claps, set: setClaps } = useControlled(() => props.claps, props.defaultClaps)
const maxed = computed(() => claps.value >= props.maxClaps)
const bubble = shallowRef<Bubble | null>(null)
// Each clap gets its own burst; 0 means none has played yet.
const burst = shallowRef(0)
const scope = useTemplateRef<HTMLElement>('scope')
const bubbleEl = useTemplateRef<HTMLElement>('bubbleEl')

const format = (value: number) => value.toLocaleString('en-US')
const formatted = computed(() => format(count.value))
const bubbleText = computed(() => bubble.value === null
  ? ''
  : bubble.value.kind === 'max'
    ? formatLabel(t.value.max, { max: format(props.maxClaps) })
    : formatLabel(t.value.streak, { count: format(bubble.value.value) }))
const ariaLabel = computed(() => formatLabel(maxed.value ? t.value.labelMax : t.value.label, { count: formatted.value }))

let streak = 0
let idleTimer: number | undefined
let holdTimer: number | undefined
let holdLoop: number | undefined
// Set once a hold has clapped, so the click on release adds no extra clap.
let held = false
// What a hold tick reads: the totals including a clap the parent has not rendered back yet.
const live = { count: count.value, claps: claps.value }
watch([count, claps], ([nextCount, nextClaps]) => {
  live.count = nextCount
  live.claps = nextClaps
}, { flush: 'sync' })

function stopHold() {
  window.clearTimeout(holdTimer)
  window.clearInterval(holdLoop)
  holdTimer = undefined
  holdLoop = undefined
}

function hand(side: typeof HANDS[number]) {
  return scope.value?.querySelector<HTMLElement>(`[data-hand='${side}']`) ?? null
}

function clap() {
  window.clearTimeout(idleTimer)
  idleTimer = window.setTimeout(() => {
    streak = 0
    bubble.value = null
  }, STREAK_IDLE)

  if (live.claps >= props.maxClaps) {
    stopHold()
    bubble.value = { kind: 'max' }
    playCap({ pitch: 0.7 })
    if (!reduce.value && scope.value) animate(scope.value, { x: [0, -2.5, 2.5, -1.5, 1.5, 0], scale: 1, rotate: 0 }, SHAKE)
    return
  }

  const nextClaps = live.claps + 1
  const nextCount = live.count + 1
  streak += 1
  bubble.value = { kind: 'streak', value: streak }
  playPop({ pitch: 1 + Math.min(streak, 12) * 0.025 })
  if (!reduce.value) {
    burst.value += 1
    if (scope.value) {
      animate(scope.value, { scale: [1, 1.14, 1], rotate: [0, -6, 0], x: 0 }, POP)
      const left = hand('left')
      const right = hand('right')
      if (left) animate(left, { rotate: [0, SWING, 0], x: [0, CLOSE, 0] }, SMACK)
      if (right) animate(right, { rotate: [0, -SWING, 0], x: [0, -CLOSE, 0] }, SMACK)
    }
    // A kick on the bubble already up; a new bubble springs in on its own.
    if (streak > 1 && bubbleEl.value) animate(bubbleEl.value, { y: [0, -4, 0], scale: [1, 1.1, 1] }, KICK)
  }
  setClaps(nextClaps)
  setCount(nextCount)
  live.claps = nextClaps
  live.count = nextCount
  emit('update:claps', nextClaps)
  emit('update:count', nextCount)
  // A parent that keeps its own numbers wins over the clap just counted.
  void nextTick(() => {
    live.claps = claps.value
    live.count = count.value
  })
}

onBeforeUnmount(() => {
  window.clearTimeout(idleTimer)
  stopHold()
})
watch(() => props.disabled, (off) => { if (off) stopHold() })

function onPointerdown(event: PointerEvent) {
  runClick(attrs.onPointerdown, event)
  if (event.defaultPrevented || event.button !== 0) return
  held = false
  stopHold()
  holdTimer = window.setTimeout(() => {
    held = true
    clap()
    holdLoop = window.setInterval(clap, HOLD_RATE)
  }, HOLD_DELAY)
}
function onPointerup(event: PointerEvent) {
  runClick(attrs.onPointerup, event)
  stopHold()
}
function onPointerleave(event: PointerEvent) {
  runClick(attrs.onPointerleave, event)
  stopHold()
}
function onPointercancel(event: PointerEvent) {
  runClick(attrs.onPointercancel, event)
  stopHold()
}
function onContextmenu(event: MouseEvent) {
  runClick(attrs.onContextmenu, event)
  // A long touch would otherwise open the context menu mid-hold.
  if (held || holdTimer !== undefined) event.preventDefault()
}
function onClick(event: MouseEvent) {
  runClick(attrs.onClick, event)
  if (held) {
    held = false
    // A keyboard click (detail 0) is a fresh press, never the release of a hold.
    if (event.detail !== 0) return
  }
  if (event.defaultPrevented) return
  clap()
}

function buttonAttrs() {
  const rest: Record<string, unknown> = { ...attrs }
  for (const key of HANDLERS) delete rest[key]
  return rest
}
</script>

<template>
  <span class="be-clap">
    <motion.button
      type="button"
      class="be-clap-button"
      v-bind="buttonAttrs()"
      :disabled="disabled"
      :data-active="claps > 0 || undefined"
      :aria-label="ariaLabel"
      :while-press="reduce ? undefined : { scale: 0.95 }"
      :transition="pressSpring"
      @pointerdown="onPointerdown"
      @pointerup="onPointerup"
      @pointerleave="onPointerleave"
      @pointercancel="onPointercancel"
      @contextmenu="onContextmenu"
      @click="onClick"
    >
      <span class="be-clap-icon">
        <span v-if="burst > 0 && !reduce" :key="burst" aria-hidden="true" class="be-clap-rays">
          <span v-for="angle in RAYS" :key="angle" class="be-clap-ray-anchor" :style="{ transform: `rotate(${angle}deg)` }">
            <motion.span
              class="be-clap-ray"
              :initial="{ opacity: 0, y: -9, scaleY: 0.4 }"
              :animate="{ opacity: [0, 1, 0], y: -15, scaleY: 1 }"
              :transition="RAY"
            />
          </span>
        </span>
        <span ref="scope" aria-hidden="true" class="be-clap-hands">
          <!-- Each hand swings about its wrist, so the fingertips meet. The right one is mirrored so the thumbs face out. -->
          <span v-for="side in HANDS" :key="side" :data-hand="side" class="be-clap-hand">
            <svg
              viewBox="0 0 24 24"
              fill="currentColor"
              :fill-opacity="claps > 0 ? 0.2 : 0"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              class="be-clap-glyph"
            >
              <path d="M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2" />
              <path d="M14 10V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2" />
              <path d="M10 10.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8" />
              <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
            </svg>
          </span>
        </span>
      </span>
      <span aria-hidden="true"><DigitSwap :value="formatted" direction="up" /></span>
    </motion.button>
    <!-- Decorative: the accessible name already carries the count. -->
    <span aria-hidden="true" class="be-clap-bubble-slot">
      <AnimatePresence>
        <motion.span
          v-if="bubble"
          key="bubble"
          class="be-clap-bubble-wrap"
          :initial="reduce ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.6 }"
          :animate="{ opacity: 1, y: 0, scale: 1 }"
          :exit="reduce ? { opacity: 0, transition: BUBBLE_OUT } : { opacity: 0, y: -6, transition: BUBBLE_OUT }"
          :transition="reduce ? BUBBLE_IN : { default: BUBBLE_SPRING, opacity: BUBBLE_IN }"
          :style="{ originY: 1 }"
        >
          <!-- The inner layer takes the per-clap kick, so it never fights the entrance. -->
          <span ref="bubbleEl" class="be-clap-bubble">
            <!-- A small tail pointing at the button, so it reads as the button speaking. -->
            <span class="be-clap-bubble-tail" />
            <span class="be-clap-bubble-text"><DigitSwap :value="bubbleText" direction="up" /></span>
          </span>
        </motion.span>
      </AnimatePresence>
    </span>
  </span>
</template>

<style scoped>
.be-clap { position: relative; display: inline-flex; }
.be-clap-button { display: inline-flex; box-sizing: border-box; height: 2.25rem; align-items: center; gap: .375rem; padding: 0 .875rem 0 .75rem; border: 1px solid var(--beui-border); border-radius: 9999px; background: transparent; color: var(--beui-muted-foreground); font: inherit; font-size: .875rem; font-weight: 500; line-height: 1.25rem; font-variant-numeric: tabular-nums; cursor: pointer; outline: none; touch-action: manipulation; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; transition: color .2s cubic-bezier(.4, 0, .2, 1), background-color .2s cubic-bezier(.4, 0, .2, 1), border-color .2s cubic-bezier(.4, 0, .2, 1); }
.be-clap-button[data-active] { border-color: color-mix(in oklab, var(--beui-primary) 30%, transparent); background: color-mix(in oklab, var(--beui-primary) 10%, transparent); color: var(--beui-primary); }
@media (hover: hover) { .be-clap-button:not([data-active]):hover { background: color-mix(in oklab, var(--beui-muted) 60%, transparent); color: var(--beui-foreground); } }
.be-clap-button:focus-visible { box-shadow: 0 0 0 2px var(--beui-background), 0 0 0 4px color-mix(in oklab, var(--beui-ring) 50%, transparent); }
.be-clap-button:disabled { pointer-events: none; opacity: .5; }
.be-clap-icon { position: relative; display: inline-flex; width: 1rem; height: 1rem; flex-shrink: 0; align-items: center; justify-content: center; }
.be-clap-rays { position: absolute; inset: 0; pointer-events: none; }
.be-clap-ray-anchor { position: absolute; top: 50%; left: 50%; width: 0; height: 0; }
.be-clap-ray { position: absolute; top: -2.5px; left: -.75px; width: 1.5px; height: 5px; border-radius: 9999px; background: var(--beui-primary); }
.be-clap-hands { position: relative; display: inline-flex; width: 1rem; height: 1rem; }
.be-clap-hand { position: absolute; inset: 0; }
.be-clap-hand[data-hand=left] { transform-origin: 30% 100%; }
.be-clap-hand[data-hand=right] { transform-origin: 70% 100%; }
.be-clap-glyph { position: absolute; width: .875rem; height: .875rem; transition: fill-opacity .2s; }
.be-clap-hand[data-hand=left] .be-clap-glyph { top: .125rem; left: -.25rem; transform: rotate(-18deg); }
.be-clap-hand[data-hand=right] .be-clap-glyph { top: .125rem; right: -.25rem; transform: rotate(18deg) scaleX(-1); }
.be-clap-bubble-slot { position: absolute; bottom: 100%; left: 50%; margin-bottom: .5rem; transform: translateX(-50%); pointer-events: none; }
.be-clap-bubble-wrap { display: inline-flex; }
.be-clap-bubble { position: relative; display: inline-flex; height: 1.75rem; align-items: center; padding: 0 .625rem; border-radius: 9999px; background: var(--beui-primary); color: var(--beui-primary-foreground, #fff); font-size: 13px; font-weight: 600; letter-spacing: -.025em; font-variant-numeric: tabular-nums; white-space: nowrap; transform-origin: 50% 100%; }
.be-clap-bubble-tail { position: absolute; bottom: -3px; left: 50%; width: .5rem; height: .5rem; border-radius: 2px; background: var(--beui-primary); transform: translateX(-50%) rotate(45deg); }
.be-clap-bubble-text { position: relative; }
</style>
