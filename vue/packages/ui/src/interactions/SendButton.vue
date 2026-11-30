<script lang="ts">
/** English defaults. Override per instance with `labels`. */
export const sendButtonMessages = {
  send: 'Send',
  sending: 'Sending',
  sent: 'Sent',
}
export type SendButtonMessages = typeof sendButtonMessages
</script>

<script setup lang="ts">
/**
 * A send that you can watch go. The paper plane winds up and takes off through the top right of the
 * pill, drawing a contrail that erases from its tail; three dots bounce while it sends; a check pops
 * in for Sent; then the plane flies back in from the bottom left, as if it had looped around.
 */
import { AnimatePresence, motion } from 'motion-v'
import { computed, onBeforeUnmount, shallowRef, watch } from 'vue'
import { easeIn, easeInOut, easeOut, pressSpring, swapSpring } from '../core/motion'
import { useReducedMotion } from '../core/reduced-motion'
import { navigateSound } from '../sounds/navigate'
import { successSound } from '../sounds/success'
import { useSound } from '../sounds/use-sound'
import TextMorph from './TextMorph.vue'

const props = defineProps<{
  /** Play a launch sound on send and a chime on success. Default: false. */
  sound?: boolean
  /** Runs the send. Return a promise to keep Sending up until it settles. */
  onSend?: () => unknown
  /** Override any built-in string, e.g. for translation. */
  labels?: Partial<SendButtonMessages>
}>()
const emit = defineEmits<{
  /** The native click, before the send starts. Call `preventDefault()` to skip it. */
  click: [event: MouseEvent]
}>()

type Phase = 'idle' | 'sending' | 'sent'

// Sending shows at least this long, so the flight always reads.
const SENDING_MS = 1000
const SENT_MS = 1800
const EXIT = { duration: 0.14, ease: easeOut } as const
const FADE = { duration: 0.16, ease: easeOut } as const
const DRAW = { duration: 0.28, ease: easeOut, delay: 0.08 } as const
// A short wind-up back and down, then away, accelerating like a throw.
const LAUNCH = { duration: 0.55, times: [0, 0.22, 1], ease: [easeOut, easeIn] }
// The contrail starts as the plane leaves the wind-up and accelerates with it, then erases from its tail.
const TRAIL = { duration: 0.8, times: [0, 0.5, 1], ease: [easeIn, easeOut], delay: 0.14 }
// The dots bounce in a wave while it sends.
const BOUNCE = { duration: 0.6, ease: easeInOut, repeat: Number.POSITIVE_INFINITY, repeatDelay: 0.1 }
const DOTS = [0, 1, 2]
const INSTANT = { duration: 0 } as const

const t = computed(() => ({ ...sendButtonMessages, ...props.labels }))
const reduce = useReducedMotion()
const soundOptions = { enabled: () => props.sound === true }
const playSend = useSound(navigateSound, soundOptions)
const playSent = useSound(successSound, soundOptions)
const phase = shallowRef<Phase>('idle')
const label = computed(() => t.value[phase.value === 'idle' ? 'send' : phase.value])
// Counts sends, so each one replays the contrail.
const flights = shallowRef(0)
let sentTimer: ReturnType<typeof setTimeout> | undefined
let waitTimer: ReturnType<typeof setTimeout> | undefined
let alive = true
onBeforeUnmount(() => {
  alive = false
  clearTimeout(sentTimer)
  clearTimeout(waitTimer)
})

watch(phase, next => {
  clearTimeout(sentTimer)
  if (next === 'sent') sentTimer = setTimeout(() => { phase.value = 'idle' }, SENT_MS)
})

async function send() {
  phase.value = 'sending'
  playSend()
  flights.value++
  const started = Date.now()
  try {
    await props.onSend?.()
  } catch {
    if (alive) phase.value = 'idle'
    return
  }
  if (!alive) return
  const wait = Math.max(0, SENDING_MS - (Date.now() - started))
  waitTimer = setTimeout(() => {
    phase.value = 'sent'
    playSent()
  }, wait)
}

function onClick(event: MouseEvent) {
  emit('click', event)
  if (event.defaultPrevented || phase.value !== 'idle') return
  void send()
}

// Comes back in from the bottom left, as if it looped around.
const planeInitial = computed(() => reduce.value ? { opacity: 0 } : { x: -18, y: 18, opacity: 0 })
const planeExit = computed(() => reduce.value
  ? { opacity: 0, transition: EXIT }
  : { x: [0, -2, 30], y: [0, 2, -30], rotate: [0, -12, 0], opacity: [1, 1, 0], transition: LAUNCH })
const planeTransition = computed(() => reduce.value ? FADE : { ...swapSpring, opacity: FADE })
const fadeIn = { opacity: 0 }
const fadeShown = { opacity: 1 }
const fadeOut = { opacity: 0, transition: EXIT }
const checkInitial = computed(() => reduce.value ? { opacity: 0 } : { opacity: 0, scale: 0.5 })
const checkExit = computed(() => reduce.value ? { opacity: 0, transition: EXIT } : { opacity: 0, scale: 0.6, transition: EXIT })
const checkTransition = computed(() => reduce.value ? FADE : { scale: pressSpring, opacity: FADE })
</script>

<template>
  <motion.button
    type="button"
    class="be-send-button"
    :data-phase="phase"
    :aria-busy="phase === 'sending' || undefined"
    :while-press="reduce || phase !== 'idle' ? undefined : { scale: 0.95 }"
    :transition="pressSpring"
    @click="onClick"
  >
    <span class="be-send-button-icon">
      <!-- The contrail, from the plane's tail up and out of the pill. -->
      <svg v-if="flights > 0 && !reduce" :key="flights" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true" class="be-send-button-trail">
        <motion.path
          d="M14 26 Q 22 22 40 4"
          :initial="{ pathLength: 0, pathOffset: 0, opacity: 0.5 }"
          :animate="{ pathLength: [0, 1, 1], pathOffset: [0, 0, 1], opacity: [0.5, 0.5, 0] }"
          :transition="TRAIL"
        />
      </svg>
      <AnimatePresence :initial="false">
        <motion.svg
          v-if="phase === 'idle'"
          key="plane"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
          class="be-send-button-face"
          :initial="planeInitial"
          :animate="{ x: 0, y: 0, rotate: 0, opacity: 1 }"
          :exit="planeExit"
          :transition="planeTransition"
        >
          <path d="M21 3L10.5 13.5" />
          <path d="M21 3l-6.5 18-4-7.5L3 9.5 21 3z" />
        </motion.svg>
        <!-- Waits for the plane to clear the pill. -->
        <motion.span
          v-else-if="phase === 'sending'"
          key="dots"
          aria-hidden="true"
          class="be-send-button-dots"
          :initial="fadeIn"
          :animate="fadeShown"
          :exit="fadeOut"
          :transition="{ ...FADE, delay: reduce ? 0 : 0.32 }"
        >
          <motion.span v-for="dot in DOTS" :key="dot" class="be-send-button-dot" :animate="reduce ? undefined : { y: [0, -3, 0] }" :transition="{ ...BOUNCE, delay: 0.32 + dot * 0.12 }" />
        </motion.span>
        <motion.svg
          v-else
          key="check"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.5"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
          class="be-send-button-face"
          :initial="checkInitial"
          :animate="{ opacity: 1, scale: 1 }"
          :exit="checkExit"
          :transition="checkTransition"
        >
          <motion.path d="M4.5 12.5l5 5L19.5 7" :initial="{ pathLength: reduce ? 1 : 0 }" :animate="{ pathLength: 1 }" :transition="reduce ? INSTANT : DRAW" />
        </motion.svg>
      </AnimatePresence>
    </span>
    <span class="be-send-button-label"><TextMorph>{{ label }}</TextMorph></span>
  </motion.button>
</template>

<style scoped>
/* The pill clips the plane, so it leaves and returns through the edge. */
.be-send-button { position: relative; display: inline-flex; box-sizing: border-box; height: 2.25rem; align-items: center; overflow: hidden; padding: 0 .625rem 0 .75rem; border: 1px solid var(--beui-primary); border-radius: 9999px; background: var(--beui-primary); color: var(--beui-primary-foreground); font: inherit; font-size: .875rem; font-weight: 500; line-height: 1.25rem; cursor: pointer; outline: none; transition: color .2s cubic-bezier(.4, 0, .2, 1), background-color .2s cubic-bezier(.4, 0, .2, 1), border-color .2s cubic-bezier(.4, 0, .2, 1); }
@media (hover: hover) { .be-send-button:not([data-phase=sent]):hover { background: color-mix(in oklab, var(--beui-primary) 90%, transparent); } }
.be-send-button[data-phase=sent] { border-color: color-mix(in oklab, var(--beui-primary) 30%, transparent); background: color-mix(in oklab, var(--beui-primary) 10%, transparent); color: var(--beui-primary); }
.be-send-button:focus-visible { box-shadow: 0 0 0 2px color-mix(in oklab, var(--beui-ring) 50%, transparent); }
.be-send-button:disabled { pointer-events: none; opacity: .5; }
.be-send-button-icon { position: relative; display: inline-flex; width: 1rem; height: 1rem; flex-shrink: 0; }
.be-send-button-trail { position: absolute; top: 50%; left: 50%; width: 2.5rem; height: 2.5rem; overflow: visible; pointer-events: none; transform: translate(-50%, -50%); }
.be-send-button-face { position: absolute; inset: 0; width: 1rem; height: 1rem; }
.be-send-button-dots { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; gap: 2px; }
.be-send-button-dot { width: 3px; height: 3px; border-radius: 9999px; background: currentColor; }
.be-send-button-label { padding: 0 .375rem; }
</style>
