<script lang="ts">
/** English defaults. Override per instance with `labels`. */
export const resendButtonMessages = {
  resend: 'Resend code',
  cooldown: 'Resend in {time}',
  sending: 'Sending',
  sent: 'Code sent',
  wait: 'Available in {time}',
  available: 'You can resend the code now',
}
export type ResendButtonMessages = typeof resendButtonMessages
</script>

<script setup lang="ts">
/**
 * A resend-code button that is its own timer. During the cooldown a primary tint charges across the
 * pill from left to right while the seconds roll down. Fully charged, the button turns solid primary,
 * the arrow spins a full turn and the label morphs to Resend code. Pressing shows a spinner while the
 * code sends, pops a check with Code sent, then charges again. A failed send returns to ready.
 */
import { AnimatePresence, motion } from 'motion-v'
import { computed, onBeforeUnmount, onMounted, shallowRef, useAttrs, useId, watch } from 'vue'
import { easeOut, pressSpring, swapSpring } from '../core/motion'
import { useReducedMotion } from '../core/reduced-motion'
import DigitSwap from '../numeric/DigitSwap.vue'
import { pingSound } from '../sounds/ping'
import { sendSound } from '../sounds/send'
import { useSound } from '../sounds/use-sound'
import { runClick, splitClick } from './count-shared'
import { formatLabel } from './labels'
import TextMorph from './TextMorph.vue'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
  /** Play a send on press and a ping once it can resend. Default: false. */
  sound?: boolean
  /** Length of the cooldown, in seconds. Default: 30 */
  seconds?: number
  /** Sends the code again. Return a promise to show Sending until it settles; Code sent shows once it resolves, then the cooldown restarts. A rejection returns the button to ready. */
  onResend?: () => unknown
  /** Start in the cooldown, as right after the first code was sent. Default: true */
  startOnMount?: boolean
  /** Override any built-in string, e.g. for translation. */
  labels?: Partial<ResendButtonMessages>
}>(), { seconds: 30, onResend: undefined, startOnMount: true })
const emit = defineEmits<{
  /** Called once the cooldown ends and the button can be pressed again. */
  available: []
}>()

type Phase = 'cooling' | 'ready' | 'sending' | 'sent'

// Checks the clock a few times a second, so a late timer never skips a digit.
const TICK_MS = 200
// Sending shows at least this long, so a fast request still reads as one.
const SENDING_MS = 500
// How long Code sent holds before the next cooldown starts.
const SENT_MS = 1200
const EXIT = { duration: 0.12, ease: easeOut } as const
const FADE = { duration: 0.16, ease: easeOut } as const
// The countdown growing in or out beside the label, as the pill resizes.
const RESIZE = { duration: 0.24, ease: easeOut } as const
// One turn per 0.8s, evenly: a spinner should never ease.
const SPIN = { duration: 0.8, ease: 'linear', repeat: Number.POSITIVE_INFINITY } as const
// The arrow's full turn as the button wakes, and the check's pop on sent: softer than swapSpring so
// the overshoot and wobble read. Specific to these two celebratory beats.
const WAKE_SPRING = { type: 'spring', stiffness: 300, damping: 12, mass: 0.8 } as const
const POP_SPRING = { type: 'spring', stiffness: 520, damping: 14, mass: 0.6 } as const
// The charge, clipped from the right so the pill's own rounding stays.
const EMPTY = 'inset(0 100% 0 0)'
const FULL = 'inset(0 0% 0 0)'
const charged = (left: number) => `inset(0 ${Math.round(left * 100)}% 0 0)`

function formatTime(total: number) {
  const minutes = Math.floor(total / 60)
  const rest = total % 60
  return `${minutes}:${String(rest).padStart(2, '0')}`
}
function isThenable(value: unknown): value is PromiseLike<unknown> {
  return typeof value === 'object' && value !== null && typeof (value as { then?: unknown }).then === 'function'
}

const attrs = useAttrs()
const t = computed(() => ({ ...resendButtonMessages, ...props.labels }))
const reduce = useReducedMotion()
const soundOptions = { enabled: () => props.sound === true }
const playSend = useSound(sendSound, soundOptions)
const playReady = useSound(pingSound, soundOptions)
const descriptionId = useId()

const phase = shallowRef<Phase>(props.startOnMount ? 'cooling' : 'ready')
// The length of the running cooldown, fixed when it starts.
const total = shallowRef(props.seconds)
const remaining = shallowRef(props.seconds)
// Counts cooldowns, so each one remounts the charge and starts it empty.
const cycle = shallowRef(0)
const announcement = shallowRef('')
const mounted = shallowRef(false)

let alive = true
let sentTimer: ReturnType<typeof setTimeout> | undefined
let waitTimer: ReturnType<typeof setTimeout> | undefined
onMounted(() => { mounted.value = true })
onBeforeUnmount(() => {
  alive = false
  clearTimeout(sentTimer)
  clearTimeout(waitTimer)
})

// The clock runs on the client only. Every cooldown is entered from another phase, so `phase`
// restarts it, and leaving the phase (or the page) clears it.
watch([phase, total, mounted], ([current, , isMounted], _, onCleanup) => {
  if (current !== 'cooling' || !isMounted) return
  const end = Date.now() + total.value * 1000
  const id = setInterval(() => {
    const left = Math.max(0, Math.ceil((end - Date.now()) / 1000))
    remaining.value = left
    if (left > 0) return
    clearInterval(id)
    phase.value = 'ready'
    announcement.value = t.value.available
    playReady()
    emit('available')
  }, TICK_MS)
  onCleanup(() => clearInterval(id))
})

function startCooldown() {
  total.value = props.seconds
  remaining.value = props.seconds
  cycle.value += 1
  phase.value = 'cooling'
}

// Code sent holds a beat, then the next cooldown starts charging.
function confirmSent() {
  phase.value = 'sent'
  announcement.value = t.value.sent
  sentTimer = setTimeout(() => { if (alive) startCooldown() }, SENT_MS)
}

function resend() {
  announcement.value = ''
  playSend()
  let result: unknown
  try {
    result = props.onResend?.()
  } catch {
    // A send that throws leaves the button ready to try again.
    return
  }
  if (!isThenable(result)) {
    confirmSent()
    return
  }
  phase.value = 'sending'
  const started = Date.now()
  Promise.resolve(result).then(() => {
    if (!alive) return
    waitTimer = setTimeout(() => { if (alive) confirmSent() }, Math.max(0, SENDING_MS - (Date.now() - started)))
  }, () => {
    if (alive) phase.value = 'ready'
  })
}

function onClick(event: MouseEvent) {
  runClick(splitClick(attrs).onClick, event)
  if (event.defaultPrevented || phase.value !== 'ready') return
  resend()
}

const ready = computed(() => phase.value === 'ready')
const filled = computed(() => phase.value !== 'cooling')
const split = computed(() => t.value.cooldown.split('{time}'))
const before = computed(() => split.value[0] ?? '')
const after = computed(() => split.value[1] ?? '')
const time = computed(() => formatTime(remaining.value))
const left = computed(() => total.value > 0 ? remaining.value / total.value : 0)
const text = computed(() => phase.value === 'cooling'
  ? before.value
  : phase.value === 'sending' ? t.value.sending : phase.value === 'sent' ? t.value.sent : t.value.resend)
const wait = computed(() => formatLabel(t.value.wait, { time: time.value }))

const swapInitial = computed(() => ({ opacity: 0, scale: reduce.value ? 1 : 0.5 }))
const swapAnimate = computed(() => ({ opacity: 1, scale: 1, transition: reduce.value ? FADE : swapSpring }))
const swapExit = computed(() => ({ opacity: 0, scale: reduce.value ? 1 : 0.5, transition: EXIT }))
const arrowAnimate = computed(() => ({
  opacity: ready.value ? 1 : 0.5,
  scale: 1,
  rotate: ready.value && !reduce.value ? 360 : 0,
  transition: { default: reduce.value ? FADE : swapSpring, rotate: ready.value ? WAKE_SPRING : { duration: 0 } },
}))
const checkInitial = computed(() => reduce.value ? swapInitial.value : { opacity: 0, scale: 0.3, rotate: -45 })
const checkAnimate = computed(() => reduce.value
  ? swapAnimate.value
  : { opacity: 1, scale: 1, rotate: 0, transition: { default: POP_SPRING, opacity: FADE } })
const spin = computed(() => reduce.value ? { rotate: 0 } : { rotate: 360 })
const spinTransition = computed(() => reduce.value ? { duration: 0 } : SPIN)
const chargeInitial = computed(() => ({ clipPath: reduce.value ? charged(1) : EMPTY, opacity: 1 }))
const chargeAnimate = computed(() => ({ clipPath: reduce.value ? charged(left.value) : FULL, opacity: 1 }))
const chargeTransition = computed(() => reduce.value ? { duration: 0 } : { duration: total.value, ease: 'linear' })
</script>

<template>
  <motion.button
    type="button"
    class="be-resend"
    v-bind="splitClick(attrs).rest"
    :data-phase="phase"
    :data-filled="filled || undefined"
    :data-ready="ready || undefined"
    :aria-label="t.resend"
    :aria-disabled="!ready || undefined"
    :aria-busy="phase === 'sending' || undefined"
    :aria-describedby="phase === 'cooling' ? descriptionId : undefined"
    :while-press="reduce || !ready ? undefined : { scale: 0.95 }"
    :transition="pressSpring"
    @click="onClick"
  >
    <!-- The charge: a primary tint filling the pill left to right as the cooldown runs. Reduced
         motion steps it once a second instead. -->
    <AnimatePresence :initial="false">
      <motion.span
        v-if="phase === 'cooling'"
        :key="cycle"
        aria-hidden="true"
        class="be-resend-charge"
        :initial="chargeInitial"
        :animate="chargeAnimate"
        :exit="{ opacity: 0, transition: FADE }"
        :transition="chargeTransition"
      />
    </AnimatePresence>

    <!-- Arrow, spinner and check trade places in one fixed slot. The arrow stays mounted from
         cooldown to ready, so it can wake up. -->
    <span aria-hidden="true" class="be-resend-icon">
      <AnimatePresence :initial="false">
        <motion.span v-if="phase === 'cooling' || phase === 'ready'" key="arrow" class="be-resend-face" :initial="swapInitial" :animate="arrowAnimate" :exit="swapExit">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" class="be-resend-glyph">
            <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
            <path d="M21 3v5h-5" />
          </svg>
        </motion.span>
        <motion.span v-else-if="phase === 'sending'" key="spinner" class="be-resend-face" :initial="swapInitial" :animate="swapAnimate" :exit="swapExit">
          <motion.span class="be-resend-spin" :animate="spin" :transition="spinTransition">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" class="be-resend-glyph">
              <path d="M21 12a9 9 0 1 1-6.219-8.56" />
            </svg>
          </motion.span>
        </motion.span>
        <motion.span v-else key="check" class="be-resend-face" :initial="checkInitial" :animate="checkAnimate" :exit="swapExit">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.75" stroke-linecap="round" stroke-linejoin="round" class="be-resend-glyph">
            <path d="M20 6 9 17l-5-5" />
          </svg>
        </motion.span>
      </AnimatePresence>
    </span>

    <!-- The pill fits the current label: TextMorph springs its own width as the words change, and
         the countdown grows in and out beside it. The digits are tabular, so the width holds while
         the seconds roll. -->
    <span aria-hidden="true" class="be-resend-text">
      <TextMorph>{{ text }}</TextMorph>
      <AnimatePresence :initial="false">
        <motion.span
          v-if="phase === 'cooling'"
          key="time"
          class="be-resend-time"
          :initial="{ width: 0, opacity: 0 }"
          :animate="{ width: 'auto', opacity: 1, transition: reduce ? FADE : RESIZE }"
          :exit="{ width: 0, opacity: 0, transition: reduce ? EXIT : RESIZE }"
        >
          <DigitSwap :value="time" direction="down" />{{ after }}
        </motion.span>
      </AnimatePresence>
    </span>

    <span v-if="phase === 'cooling'" :id="descriptionId" class="be-resend-sr">{{ wait }}</span>
  </motion.button>
  <!-- Speaks when the button wakes up and when a code is sent, never on each second. -->
  <span aria-live="polite" class="be-resend-sr">{{ announcement }}</span>
</template>

<style scoped>
.be-resend { position: relative; display: inline-flex; box-sizing: border-box; height: 2.5rem; align-items: center; gap: .5rem; padding: 0 1rem; border: 1px solid var(--beui-border-strong); border-radius: 9999px; background: color-mix(in oklab, var(--beui-foreground) 4%, transparent); color: var(--beui-muted-foreground); font: inherit; font-size: .875rem; font-weight: 500; line-height: 1.25rem; cursor: not-allowed; outline: none; transition: color .2s cubic-bezier(.4, 0, .2, 1), background-color .2s cubic-bezier(.4, 0, .2, 1), border-color .2s cubic-bezier(.4, 0, .2, 1); }
.be-resend[data-filled] { border-color: var(--beui-primary); background: var(--beui-primary); color: var(--beui-primary-foreground); }
.be-resend[data-ready] { cursor: pointer; }
.be-resend[data-phase=sending], .be-resend[data-phase=sent] { cursor: default; }
@media (hover: hover) { .be-resend[data-ready]:hover { background: color-mix(in oklab, var(--beui-primary) 90%, transparent); } }
.be-resend:focus-visible { box-shadow: 0 0 0 2px var(--beui-background), 0 0 0 4px color-mix(in oklab, var(--beui-ring) 50%, transparent); }
.be-resend:disabled { pointer-events: none; opacity: .5; }
.be-resend-charge { position: absolute; inset: -1px; border-radius: 9999px; background: color-mix(in oklab, var(--beui-primary) 15%, transparent); pointer-events: none; }
.be-resend-icon { position: relative; display: inline-flex; width: 1rem; height: 1rem; flex-shrink: 0; }
.be-resend-face { position: absolute; inset: 0; display: inline-flex; }
.be-resend-spin { display: block; width: 1rem; height: 1rem; }
.be-resend-glyph { width: 1rem; height: 1rem; }
.be-resend-text { position: relative; display: inline-flex; align-items: baseline; white-space: pre; font-variant-numeric: tabular-nums; }
.be-resend-time { display: inline-flex; align-items: baseline; overflow: hidden; color: var(--beui-foreground); }
.be-resend-sr { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
</style>
