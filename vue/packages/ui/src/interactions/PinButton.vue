<script lang="ts">
/** English defaults. Override per instance with `labels`. */
export const pinButtonMessages = {
  pin: 'Pin',
  pinned: 'Pinned',
  pinName: 'Pin {name}',
}
export type PinButtonMessages = typeof pinButtonMessages
</script>

<script setup lang="ts">
/**
 * A pin toggle. Pinning lifts the pin and leans it back, then drops it straight into place with a
 * small bounce while a ring pulses at its tip and the head fills. Unpinning pops it up and back to
 * the outline, faster, while the label morphs between Pin and Pinned.
 */
import { animate, motion } from 'motion-v'
import { computed, onBeforeUnmount, useAttrs, useTemplateRef, watch } from 'vue'
import Tooltip from '../controls/tooltip/Tooltip.vue'
import { easeOut, pressSpring } from '../core/motion'
import { useReducedMotion } from '../core/reduced-motion'
import { useOpenState } from '../primitives/state'
import { liftSound } from '../sounds/lift'
import { snapSound } from '../sounds/snap'
import { useSound } from '../sounds/use-sound'
import { runClick, splitClick } from './count-shared'
import { formatLabel } from './labels'
import TextMorph from './TextMorph.vue'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
  /** Play a snap on pin and a soft lift on unpin. Default: false. */
  sound?: boolean
  /** Whether the item is pinned, for controlled use. */
  pinned?: boolean
  /** Whether it starts pinned when uncontrolled. Default: false */
  defaultPinned?: boolean
  /** Show Pin / Pinned next to the icon. Icon only, with a tooltip, when false. Default: true */
  showLabel?: boolean
  /** What is being pinned, for the accessible name ("Pin {name}"). */
  name?: string
  /** Override any built-in string, e.g. for translation. */
  labels?: Partial<PinButtonMessages>
}>(), { pinned: undefined, defaultPinned: false, showLabel: true, name: undefined })
const emit = defineEmits<{
  /** Called with the next state when the pin is toggled. */
  'update:pinned': [pinned: boolean]
}>()

// How high the pin lifts (px) and how far it leans (deg) before it drops, and how high and far it
// pops when pulled out.
const LIFT = -7
const LEAN = -22
const POP = -6
const POP_LEAN = 18
// The wind-up before the drop: quick, so the press still feels instant.
const WIND_UP = { duration: 0.12, ease: easeOut } as const
// The drop lands on an underdamped spring so the pin bounces as it seats. Tuned for a 7px fall; the
// shared springs are too damped to show it.
const LAND = { type: 'spring', stiffness: 640, damping: 12, mass: 0.6 } as const
// The shadow under the tip: small and faint while the pin is up, full as it lands, then gone once
// it has seated.
const SHADOW_UP = { duration: 0.12, ease: easeOut } as const
const SHADOW_LAND = { duration: 0.14, ease: easeOut } as const
const SHADOW_OUT = { duration: 0.3, ease: easeOut, delay: 0.12 } as const
// Pulling out is one quicker pop and back, no bounce.
const UNPIN = { duration: 0.24, ease: easeOut, times: [0, 0.4, 1] }
// The tip ring pulses once as the pin lands.
const RING = { duration: 0.4, ease: easeOut } as const
const FILL = { duration: 0.2, ease: easeOut } as const
const DRAIN = { duration: 0.12, ease: easeOut } as const

const attrs = useAttrs()
const t = computed(() => ({ ...pinButtonMessages, ...props.labels }))
const reduce = useReducedMotion()
const soundOptions = { enabled: () => props.sound === true }
const playPin = useSound(snapSound, soundOptions)
const playUnpin = useSound(liftSound, soundOptions)
const { open: pinned, setOpen: setPinned } = useOpenState(() => props.pinned, props.defaultPinned, next => emit('update:pinned', next))
const head = useTemplateRef<HTMLElement>('head')
const ring = useTemplateRef<HTMLElement>('ring')
const shadow = useTemplateRef<HTMLElement>('shadow')
const label = computed(() => props.name ? formatLabel(t.value.pinName, { name: props.name }) : t.value.pin)

// Everything still playing, so leaving the page cuts it short.
const running = new Set<{ stop: () => void }>()
onBeforeUnmount(() => {
  for (const controls of running) controls.stop()
  running.clear()
})
function play(...args: Parameters<typeof animate>) {
  const controls = animate(...args)
  running.add(controls)
  void controls.then(() => running.delete(controls), () => running.delete(controls))
  return controls
}

// Runs on every change of state, controlled or not, and never on mount.
watch(pinned, (now, _, onCleanup) => {
  if (reduce.value) return
  const headEl = head.value
  const ringEl = ring.value
  const shadowEl = shadow.value
  if (!headEl || !ringEl || !shadowEl) return
  let cancelled = false
  onCleanup(() => { cancelled = true })
  if (now) {
    void (async () => {
      void play(shadowEl, { scale: 0.5, opacity: 0.25 }, SHADOW_UP)
      await play(headEl, { y: LIFT, rotate: LEAN }, WIND_UP)
      if (cancelled) return
      void play(ringEl, { scale: [0.4, 2.6], opacity: [0.9, 0] }, { ...RING, delay: 0.06 })
      void (async () => {
        await play(shadowEl, { scale: 1, opacity: 0.6 }, SHADOW_LAND)
        if (!cancelled) void play(shadowEl, { opacity: 0 }, SHADOW_OUT)
      })()
      await play(headEl, { y: 0, rotate: 0 }, LAND)
    })()
  } else {
    void play(ringEl, { opacity: 0 }, { duration: 0 })
    // The shadow shrinks away as the pin yanks up, then is gone.
    void play(shadowEl, { scale: [1, 0.4], opacity: [0.5, 0] }, UNPIN)
    void play(headEl, { y: [0, POP, 0], rotate: [0, POP_LEAN, 0] }, UNPIN)
  }
}, { flush: 'post' })

function onClick(event: MouseEvent) {
  runClick(splitClick(attrs).onClick, event)
  if (event.defaultPrevented) return
  const next = !pinned.value
  if (next) playPin()
  else playUnpin()
  setPinned(next)
}

const fill = computed(() => ({ opacity: pinned.value ? 1 : 0 }))
const fillTransition = computed(() => pinned.value ? { ...FILL, delay: reduce.value ? 0 : 0.12 } : DRAIN)
</script>

<template>
  <!-- Icon only, the label rides in a tooltip. With a visible label the tooltip never shows. -->
  <Tooltip side="top" :content="label" :disabled="showLabel">
    <motion.button
      type="button"
      class="be-pin-button"
      v-bind="splitClick(attrs).rest"
      :data-pinned="pinned || undefined"
      :data-label="showLabel || undefined"
      :aria-pressed="pinned"
      :aria-label="label"
      :while-press="reduce ? undefined : { scale: 0.95 }"
      :transition="pressSpring"
      @click="onClick"
    >
      <span aria-hidden="true" class="be-pin-button-icon">
        <!-- The shadow and ring sit on the surface at the tip, outside the moving pin. -->
        <span ref="shadow" class="be-pin-button-shadow" />
        <span ref="ring" class="be-pin-button-ring" />
        <!-- Leans about the tip, so the needle stays over the spot it lands on. -->
        <span ref="head" class="be-pin-button-head">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="be-pin-button-glyph">
            <path d="M12 17v5" />
            <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
          </svg>
          <motion.span class="be-pin-button-filled" :initial="false" :animate="fill" :transition="fillTransition">
            <svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="be-pin-button-glyph">
              <path d="M12 17v5" />
              <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
            </svg>
          </motion.span>
        </span>
      </span>
      <!-- The button's name stays "Pin"; the state is aria-pressed. -->
      <span v-if="showLabel" aria-hidden="true" class="be-pin-button-label"><TextMorph>{{ pinned ? t.pinned : t.pin }}</TextMorph></span>
    </motion.button>
  </Tooltip>
</template>

<style scoped>
.be-pin-button { display: inline-flex; box-sizing: border-box; width: 2rem; height: 2rem; align-items: center; justify-content: center; padding: 0; border: 1px solid var(--beui-border); border-radius: 9999px; background: transparent; color: var(--beui-muted-foreground); font: inherit; font-size: .875rem; font-weight: 500; line-height: 1.25rem; cursor: pointer; outline: none; transition: color .2s cubic-bezier(.4, 0, .2, 1), background-color .2s cubic-bezier(.4, 0, .2, 1), border-color .2s cubic-bezier(.4, 0, .2, 1); }
.be-pin-button[data-label] { width: auto; justify-content: flex-start; padding: 0 .5rem 0 .625rem; }
.be-pin-button[data-pinned] { border-color: color-mix(in oklab, var(--beui-primary) 30%, transparent); background: color-mix(in oklab, var(--beui-primary) 10%, transparent); color: var(--beui-primary); }
@media (hover: hover) { .be-pin-button:not([data-pinned]):hover { background: color-mix(in oklab, var(--beui-muted) 60%, transparent); color: var(--beui-foreground); } }
.be-pin-button:focus-visible { box-shadow: 0 0 0 2px var(--beui-background), 0 0 0 4px color-mix(in oklab, var(--beui-ring) 50%, transparent); }
.be-pin-button:disabled { pointer-events: none; opacity: .5; }
.be-pin-button-icon { position: relative; display: inline-flex; width: 1rem; height: 1rem; flex-shrink: 0; }
/* `translate` rather than `transform`, so the animated scale composes with the centering. */
.be-pin-button-shadow { position: absolute; top: 94%; left: 50%; width: .625rem; height: .25rem; border-radius: 9999px; background: currentColor; opacity: 0; filter: blur(1px); translate: -50% -50%; pointer-events: none; }
.be-pin-button-ring { position: absolute; top: 92%; left: 50%; box-sizing: border-box; width: .375rem; height: .375rem; border: 1px solid var(--beui-primary); border-radius: 9999px; opacity: 0; translate: -50% -50%; pointer-events: none; }
.be-pin-button-head { position: relative; display: inline-flex; width: 1rem; height: 1rem; transform-origin: 50% 92%; }
.be-pin-button-glyph { width: 1rem; height: 1rem; }
.be-pin-button-filled { position: absolute; inset: 0; display: inline-flex; }
.be-pin-button-label { padding: 0 .375rem; }
</style>
