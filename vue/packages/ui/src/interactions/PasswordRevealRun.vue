<script lang="ts">
/** One reveal or mask pass over the text in the field. */
export interface PasswordRun {
  /** Bumps on every toggle, so a new run remounts its characters. */
  id: number
  /** True while showing letters, false while masking them. */
  reveal: boolean
  /** The text the run animates; it ends early if the value changes. */
  text: string
}
</script>

<script setup lang="ts">
/**
 * The layer that plays over the real input while a password is revealed or masked. Revealing bursts
 * each masked dot and bounces its letter in, left to right; hiding squashes the letters back into
 * dots right to left, a little faster. It never takes pointer events, so typing, the caret and
 * selection keep working underneath.
 */
import { motion } from 'motion-v'
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { easeOut } from '../core/motion'

const props = defineProps<{
  /** The pass to play. */
  run: PasswordRun
}>()
const emit = defineEmits<{
  /** Called once, when the last character has landed. */
  done: []
}>()

// The reveal walks left to right: each dot bursts and its letter drops in on a bouncy spring, the
// start times spread so the word lands within ~0.35s.
const REVEAL_STEP = 0.035
const REVEAL_SPAN = 0.3
// Hiding walks right to left and runs quicker, so masking never lags.
const HIDE_STEP = 0.018
const HIDE_SPAN = 0.14
// Letters land with a visible bounce: well under critical damping, so each one overshoots its line
// once and settles. Specific to this playful reveal.
const LETTER_SPRING = { type: 'spring', stiffness: 520, damping: 13, mass: 0.6 } as const
// Dots pop back in with the same character, a touch stiffer so masking still reads as quick.
const DOT_SPRING = { type: 'spring', stiffness: 640, damping: 15, mass: 0.5 } as const
const BURST = { duration: 0.2, ease: easeOut } as const
const QUICK = { duration: 0.12, ease: easeOut } as const
const BULLET = '•'

const chars = computed(() => Array.from(props.run.text))
const step = computed(() => props.run.reveal
  ? Math.min(REVEAL_STEP, REVEAL_SPAN / chars.value.length)
  : Math.min(HIDE_STEP, HIDE_SPAN / chars.value.length))
// The character that finishes last ends the run.
const lastIndex = computed(() => props.run.reveal ? chars.value.length - 1 : 0)
const delayOf = (index: number) => (props.run.reveal ? index : chars.value.length - 1 - index) * step.value

const letterInitial = computed(() => props.run.reveal
  ? { opacity: 0, y: -7, scale: 0.4, filter: 'blur(3px)' }
  : { opacity: 1, y: 0, scaleY: 1, filter: 'blur(0px)' })
const letterAnimate = computed(() => props.run.reveal
  ? { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }
  : { opacity: 0, y: 2, scaleY: 0.2, filter: 'blur(2px)' })
const dotInitial = computed(() => props.run.reveal ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0 })
const dotAnimate = computed(() => props.run.reveal ? { opacity: 0, scale: 2.2 } : { opacity: 1, scale: 1 })
// Blur and opacity run on short tweens so the spring's overshoot never pushes them past their ends.
function letterTransition(index: number) {
  const delay = delayOf(index)
  return props.run.reveal
    ? { default: { ...LETTER_SPRING, delay }, opacity: { ...QUICK, delay }, filter: { ...BURST, delay } }
    : { default: { ...QUICK, delay }, filter: { ...QUICK, delay } }
}
function dotTransition(index: number) {
  const delay = delayOf(index)
  return props.run.reveal
    ? { default: { ...BURST, delay }, opacity: { ...BURST, delay } }
    : { default: { ...DOT_SPRING, delay: delay + 0.04 }, opacity: { ...QUICK, delay: delay + 0.04 } }
}

let finished = false
let guard: ReturnType<typeof setTimeout> | undefined
function finish() {
  if (finished) return
  finished = true
  emit('done')
}
// The last character ends the run; the timer covers an animation that never reports back (a hidden tab).
onMounted(() => { guard = setTimeout(finish, (chars.value.length * step.value + 1.2) * 1000) })
onBeforeUnmount(() => clearTimeout(guard))
</script>

<template>
  <div aria-hidden="true" class="be-password-run">
    <!-- Characters never reorder within a run, so the index is a stable key. -->
    <span v-for="(char, index) in chars" :key="index" class="be-password-cell">
      <!-- The letter drops in from above, small and soft, and bounces onto its line; hiding squashes
           it flat into the baseline. -->
      <motion.span
        class="be-password-letter"
        :style="{ originX: 0.5, originY: 1 }"
        :initial="letterInitial"
        :animate="letterAnimate"
        :transition="letterTransition(index)"
        @animation-complete="run.reveal && index === lastIndex && finish()"
      >{{ char }}</motion.span>
      <!-- The dot bursts outward as its letter lands, and pops back in on a spring when the letter
           squashes away. -->
      <motion.span
        class="be-password-dot"
        :initial="dotInitial"
        :animate="dotAnimate"
        :transition="dotTransition(index)"
        @animation-complete="!run.reveal && index === lastIndex && finish()"
      >{{ BULLET }}</motion.span>
    </span>
  </div>
</template>

<style scoped>
.be-password-run { position: absolute; inset: 1px; display: flex; align-items: center; overflow: hidden; padding: 0 2.5rem 0 .875rem; border-radius: 9999px; color: var(--beui-foreground); font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: .875rem; line-height: 1.25rem; white-space: pre; pointer-events: none; }
.be-password-cell { position: relative; display: inline-block; }
.be-password-letter { display: inline-block; }
.be-password-dot { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; }
</style>
