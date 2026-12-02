<script lang="ts">
/** English defaults. Override per instance with `labels`. */
export const muteToggleMessages = {
  mute: 'Mute',
}
export type MuteToggleMessages = typeof muteToggleMessages
</script>

<script setup lang="ts">
/**
 * A mute toggle. Muting recoils the speaker, folds the waves back into it from the outside in, then
 * cuts a slash through it, leaving a clean gap. Unmuting lifts the slash, the speaker pumps, the
 * waves spring back out from the inside, and a pulse ripples past them.
 */
import { motion } from 'motion-v'
import { computed, shallowRef, useId, watch } from 'vue'
import { easeIn, easeOut, pressSpring } from '../core/motion'
import { useReducedMotion } from '../core/reduced-motion'
import { toggleOffSound, toggleOnSound } from '../sounds/toggle'
import { useSound } from '../sounds/use-sound'
import { passClick, withoutClick } from './click-attrs'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
  /** Play a falling or rising tone when muting or unmuting. Default: false. */
  sound?: boolean
  /** Whether sound is muted, for controlled use. Use `v-model:muted`. */
  muted?: boolean
  /** Whether it starts muted when uncontrolled. Default: false */
  defaultMuted?: boolean
  /** Override any built-in string, e.g. for translation. */
  labels?: Partial<MuteToggleMessages>
}>(), { muted: undefined, defaultMuted: false })
const emit = defineEmits<{
  /** The new muted state, for `v-model:muted`. */
  'update:muted': [muted: boolean]
  /** The new muted state when the button is pressed. */
  mutedChange: [muted: boolean]
}>()

const SPEAKER = 'M11 5L6 9H3v6h3l5 4V5z'
const INNER = 'M15.5 8.5a5 5 0 0 1 0 7'
const OUTER = 'M18.5 5.5a9.5 9.5 0 0 1 0 13'
const SLASH = 'M3 3l18 18'

// Waves fold back into the speaker quickly; they spring back out.
const FOLD = { duration: 0.16, ease: easeIn } as const
const CUT = { duration: 0.22, ease: easeOut } as const
const FADE = { duration: 0.16, ease: easeOut } as const
// One wave waits for the next, so sound reads as draining into the speaker (outer first) or
// spreading out of it (inner first).
const STAGGER = 0.07
// The slash cuts once the waves have gone, and lifts before they return.
const CUT_DELAY = 0.12
const RIPPLE = { duration: 0.6, ease: easeOut, delay: 0.2 } as const
const INSTANT = { duration: 0 } as const

const reduce = useReducedMotion()
const soundOptions = { enabled: () => props.sound === true }
const playMute = useSound(toggleOffSound, soundOptions)
const playUnmute = useSound(toggleOnSound, soundOptions)
const strings = computed(() => ({ ...muteToggleMessages, ...props.labels }))
const internal = shallowRef(props.defaultMuted)
const muted = computed(() => props.muted ?? internal.value)
const mask = `mute-gap-${useId().replace(/[^\w-]/g, '')}`

// Each unmute, from a click or a controlled change, sends one pulse.
const pulse = shallowRef(0)
watch(muted, (value) => { if (!value) pulse.value++ })

// Waves shrink toward the speaker, so they read as going back into it.
const wave = (step: number) => ({
  initial: false as const,
  style: { originX: 0, originY: 0.5 },
  animate: { scale: muted.value && !reduce.value ? 0.3 : 1, opacity: muted.value ? 0 : 1 },
  transition: muted.value
    ? { scale: reduce.value ? INSTANT : { ...FOLD, delay: step * STAGGER }, opacity: { ...FOLD, delay: step * STAGGER } }
    : {
        scale: reduce.value ? INSTANT : { ...pressSpring, delay: CUT_DELAY + step * STAGGER },
        opacity: { ...FADE, delay: (reduce.value ? 0 : CUT_DELAY) + step * STAGGER },
      },
})
const slash = computed(() => ({
  initial: false as const,
  animate: { pathLength: muted.value ? 1 : 0 },
  transition: reduce.value ? INSTANT : muted.value ? { ...CUT, delay: CUT_DELAY } : FOLD,
}))
// Recoils when the sound is cut; pumps when it comes back.
const speaker = computed(() => ({
  animate: reduce.value ? { x: 0, scale: 1 } : muted.value ? { x: [0, -1.5, 0], scale: 1 } : { x: 0, scale: [1, 1.14, 1] },
  transition: muted.value ? { duration: 0.3, ease: easeOut } : { duration: 0.34, ease: easeOut, delay: CUT_DELAY },
}))

// A listener on the component runs first and may veto the toggle with `preventDefault()`. The
// template binds the other attributes last, as upstream spreads its rest props last, so a caller's
// `aria-label` or `type` wins.
function onClick(event: MouseEvent, listener: unknown) {
  if (passClick(event, listener)) toggle()
}
function toggle() {
  const next = !muted.value
  if (next) playMute()
  else playUnmute()
  if (props.muted === undefined) internal.value = next
  emit('update:muted', next)
  emit('mutedChange', next)
}
</script>

<template>
  <motion.button
    type="button"
    class="be-mute"
    :class="{ 'be-mute-off': muted }"
    :aria-pressed="muted"
    :aria-label="strings.mute"
    :while-press="reduce ? undefined : { scale: 0.92 }"
    :transition="pressSpring"
    v-bind="withoutClick($attrs)"
    @click="onClick($event, $attrs.onClick)"
  >
    <!-- motion-v listens for focus on every motion element, and Chromium makes an SVG element with
         focus listeners a Tab stop: tabindex="-1" on each path keeps the button the only one. -->
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="be-mute-icon">
      <defs>
        <!-- The slash cuts a gap through the speaker as it draws. -->
        <mask :id="mask" maskUnits="userSpaceOnUse" x="-4" y="-4" width="32" height="32">
          <rect x="-4" y="-4" width="32" height="32" fill="white" stroke="none" />
          <motion.path tabindex="-1" :d="SLASH" stroke="black" :stroke-width="5.5" v-bind="slash" />
        </mask>
      </defs>
      <g :mask="`url(#${mask})`">
        <motion.path tabindex="-1" :d="SPEAKER" :style="{ originX: 1, originY: 0.5 }" :initial="false" v-bind="speaker" />
        <motion.path tabindex="-1" :d="INNER" v-bind="wave(muted ? 1 : 0)" />
        <motion.path tabindex="-1" :d="OUTER" v-bind="wave(muted ? 0 : 1)" />
        <!-- One pulse travels past the outer wave and fades. -->
        <motion.path tabindex="-1"
          v-if="pulse > 0 && !muted && !reduce"
          :key="pulse"
          :d="OUTER"
          :style="{ originX: 0, originY: 0.5 }"
          :initial="{ x: 0, scale: 1, opacity: 0 }"
          :animate="{ x: 4, scale: 1.18, opacity: [0, 0.5, 0] }"
          :transition="RIPPLE"
        />
      </g>
      <motion.path tabindex="-1" :d="SLASH" v-bind="slash" />
    </svg>
  </motion.button>
</template>

<style scoped>
.be-mute { box-sizing: border-box; display: inline-flex; width: 2.5rem; height: 2.5rem; align-items: center; justify-content: center; margin: 0; padding: 0; border: 1px solid var(--beui-border); border-radius: 9999px; background: none; color: var(--beui-foreground); font: inherit; outline: none; transition: color .2s cubic-bezier(.4, 0, .2, 1), background-color .2s cubic-bezier(.4, 0, .2, 1), border-color .2s cubic-bezier(.4, 0, .2, 1); }
.be-mute:not(:disabled) { cursor: pointer; }
.be-mute-off { color: var(--beui-muted-foreground); }
.be-mute:focus-visible { box-shadow: 0 0 0 2px color-mix(in oklab, var(--beui-ring) 50%, transparent); }
.be-mute:disabled { pointer-events: none; opacity: .5; }
/* motion-v puts focus listeners on every motion element, and Chromium lets a click focus an svg shape that has one. Without this, pressing the speaker would focus its path, not the button, and Space would then do nothing. */
.be-mute-icon { width: 1.25rem; height: 1.25rem; overflow: visible; pointer-events: none; }
@media (hover: hover) {
  .be-mute:hover { background: color-mix(in oklab, var(--beui-muted) 60%, transparent); }
}
</style>
