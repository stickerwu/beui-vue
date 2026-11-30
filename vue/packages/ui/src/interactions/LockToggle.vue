<script lang="ts">
/** English defaults. Override per instance with `labels`. */
export const lockToggleMessages = {
  lock: 'Lock',
  locked: 'Locked',
  unlocked: 'Unlocked',
}
export type LockToggleMessages = typeof lockToggleMessages
</script>

<script setup lang="ts">
/**
 * A padlock toggle. Locking swings the shackle back over the body and drops it in with a knock, then
 * the body fills solid around a cut-out keyhole and the key turns. Unlocking turns the key back,
 * drains the fill, and pops the shackle up and open, while the label morphs between Locked and
 * Unlocked.
 */
import { motion } from 'motion-v'
import { computed, useId } from 'vue'
import { easeInOut, easeOut, pressSpring } from '../core/motion'
import { useReducedMotion } from '../core/reduced-motion'
import { pressSound } from '../sounds/press'
import { tapSound } from '../sounds/tap'
import { useSound } from '../sounds/use-sound'
import { useOpenState } from '../primitives/state'
import TextMorph from './TextMorph.vue'

const props = withDefaults(defineProps<{
  /** Play a press on locking and a tap on unlocking. Default: false. */
  sound?: boolean
  /** Whether the padlock is locked, for controlled use. */
  locked?: boolean
  /** Whether it starts locked when uncontrolled. Default: true */
  defaultLocked?: boolean
  /** Show Locked / Unlocked next to the padlock. */
  showLabel?: boolean
  /** Override any built-in string, e.g. for translation. */
  labels?: Partial<LockToggleMessages>
}>(), { locked: undefined, defaultLocked: true, showLabel: true })
const emit = defineEmits<{
  /** Called with the next state when the padlock is toggled. */
  'update:locked': [locked: boolean]
  /** The native click, before the toggle. Call `preventDefault()` to keep the state. */
  click: [event: MouseEvent]
}>()

// How far the shackle lifts clear of the body, how far it swings open on its right leg, and how far
// it overshoots when it drops home.
const LIFT = -3.5
const SWING = -34
const SEAT = 1
// Locking: swing back over the body, drop in past home, settle.
const CLOSE = { duration: 0.5, ease: easeOut, times: [0, 0.42, 0.7, 1] }
// Unlocking: a short press down, pop up, then swing open.
const OPEN = { duration: 0.46, ease: easeOut, times: [0, 0.14, 0.42, 1] }
// The body knocks down as the shackle seats.
const KNOCK = { duration: 0.5, ease: easeOut, times: [0, 0.62, 0.78, 1] }
const TWIST = { duration: 0.34, ease: easeInOut } as const
const FILL = { duration: 0.2, ease: easeOut } as const
// The body fills once the shackle has seated, and the key turns after.
const FILL_DELAY = 0.3
const TWIST_DELAY = 0.34
const INSTANT = { duration: 0 } as const
// Origins are fractions of each shape's own box (motion owns transform-origin on SVG). The keyhole
// spans y 13.75 to 17.75 and turns about its round head at 15.25.
const KEYHOLE_ORIGIN = { transformBox: 'fill-box', originX: 0.5, originY: 0.375 } as const
// Hinged on the right leg, where it meets the body.
const SHACKLE_ORIGIN = { transformBox: 'fill-box', originX: 1, originY: 1 } as const

const t = computed(() => ({ ...lockToggleMessages, ...props.labels }))
const reduce = useReducedMotion()
const soundOptions = { enabled: () => props.sound === true }
const playLock = useSound(pressSound, soundOptions)
const playUnlock = useSound(tapSound, soundOptions)
const { open: locked, setOpen: setLocked } = useOpenState(() => props.locked, props.defaultLocked, next => emit('update:locked', next))
const mask = `lock-keyhole-${useId().replace(/[^\w-]/g, '')}`

const shackle = computed(() => reduce.value
  ? { y: 0, rotate: locked.value ? 0 : SWING }
  : locked.value
    ? { y: [LIFT, LIFT, SEAT, 0], rotate: [SWING, 0, 0, 0] }
    : { y: [0, 0.75, LIFT, LIFT], rotate: [0, 0, 0, SWING] })
const shackleTransition = computed(() => reduce.value ? INSTANT : locked.value ? CLOSE : OPEN)
const body = computed(() => reduce.value || !locked.value ? { y: 0 } : { y: [0, 0, 0.75, 0] })
// The key turns a quarter and back: clockwise to lock, back to open.
const twist = computed(() => reduce.value ? { rotate: 0 } : { rotate: [0, locked.value ? 90 : -90, 0] })
const twistTransition = computed(() => reduce.value ? INSTANT : { ...TWIST, delay: locked.value ? TWIST_DELAY : 0 })
const fill = computed(() => locked.value ? 1 : 0)
const fillTransition = computed(() => ({ ...FILL, delay: locked.value && !reduce.value ? FILL_DELAY : 0 }))

function onClick(event: MouseEvent) {
  emit('click', event)
  if (event.defaultPrevented) return
  const next = !locked.value
  if (next) playLock()
  else playUnlock()
  setLocked(next)
}
</script>

<template>
  <motion.button
    type="button"
    class="be-lock-toggle"
    :data-locked="locked || undefined"
    :data-label="showLabel || undefined"
    :aria-pressed="locked"
    :aria-label="t.lock"
    :while-press="reduce ? undefined : { scale: 0.95 }"
    :transition="pressSpring"
    @click="onClick"
  >
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="be-lock-toggle-icon">
      <defs>
        <!-- The keyhole, cut out of the solid body, turning with the key. -->
        <mask :id="mask" mask-units="userSpaceOnUse" x="0" y="0" width="24" height="24">
          <rect width="24" height="24" fill="white" stroke="none" />
          <motion.g fill="black" stroke="black" :style="KEYHOLE_ORIGIN" :initial="false" :animate="twist" :transition="twistTransition">
            <circle cx="12" cy="15.25" r="1.5" stroke="none" />
            <path d="M12 15.25v2.5" stroke-width="1.6" />
          </motion.g>
        </mask>
      </defs>
      <motion.path d="M8 11V7a4 4 0 0 1 8 0v4" :style="SHACKLE_ORIGIN" :initial="false" :animate="shackle" :transition="shackleTransition" />
      <motion.g :initial="false" :animate="body" :transition="reduce ? INSTANT : KNOCK">
        <motion.rect x="4.5" y="11" width="15" height="10" rx="2" fill="currentColor" stroke="none" :mask="`url(#${mask})`" :initial="false" :animate="{ fillOpacity: fill }" :transition="fillTransition" />
        <rect x="4.5" y="11" width="15" height="10" rx="2" />
        <!-- The keyhole drawn in ink while the body is open. -->
        <motion.g fill="currentColor" stroke="currentColor" :style="KEYHOLE_ORIGIN" :initial="false" :animate="{ ...twist, opacity: 1 - fill }" :transition="{ rotate: twistTransition, opacity: fillTransition }">
          <circle cx="12" cy="15.25" r="1.5" stroke="none" />
          <path d="M12 15.25v2.5" stroke-width="1.6" />
        </motion.g>
      </motion.g>
    </svg>
    <!-- The button's name stays "Lock"; the state is aria-pressed. -->
    <span v-if="showLabel" aria-hidden="true" class="be-lock-toggle-label"><TextMorph>{{ locked ? t.locked : t.unlocked }}</TextMorph></span>
  </motion.button>
</template>

<style scoped>
.be-lock-toggle { display: inline-flex; box-sizing: border-box; width: 2.25rem; height: 2.25rem; align-items: center; justify-content: center; padding: 0; border: 1px solid var(--beui-border); border-radius: 9999px; background: transparent; color: var(--beui-muted-foreground); font: inherit; font-size: .875rem; font-weight: 500; line-height: 1.25rem; cursor: pointer; outline: none; transition: color .2s cubic-bezier(.4, 0, .2, 1), background-color .2s cubic-bezier(.4, 0, .2, 1), border-color .2s cubic-bezier(.4, 0, .2, 1); }
.be-lock-toggle[data-label] { width: auto; justify-content: flex-start; padding: 0 .5rem 0 .625rem; }
.be-lock-toggle[data-locked] { border-color: color-mix(in oklab, var(--beui-primary) 30%, transparent); background: color-mix(in oklab, var(--beui-primary) 10%, transparent); color: var(--beui-primary); }
@media (hover: hover) { .be-lock-toggle:not([data-locked]):hover { background: color-mix(in oklab, var(--beui-muted) 60%, transparent); color: var(--beui-foreground); } }
.be-lock-toggle:focus-visible { box-shadow: 0 0 0 2px color-mix(in oklab, var(--beui-ring) 50%, transparent); }
.be-lock-toggle:disabled { pointer-events: none; opacity: .5; }
.be-lock-toggle-icon { width: 1rem; height: 1rem; flex-shrink: 0; overflow: visible; }
.be-lock-toggle-label { padding: 0 .375rem; }
</style>
