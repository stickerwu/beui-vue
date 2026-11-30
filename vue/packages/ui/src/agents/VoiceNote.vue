<script lang="ts">
/** English defaults. Override per instance with `labels`. */
export const voiceNoteMessages = {
  record: 'Record voice note',
  send: 'Send voice note',
  discard: 'Discard recording',
  recording: 'Recording',
  sent: 'Voice note sent',
}
export type VoiceNoteMessages = typeof voiceNoteMessages
</script>

<script setup lang="ts">
/**
 * A mic button that opens into a recording bar: discard, a timer, a live waveform and send. The
 * bar springs out of the mic's circle to both sides at once and folds back into the centre on
 * send or discard, where the mic briefly shows a check. Recording itself is the app's: start it
 * on `@record-start` and pass the input level in, so the waveform moves with the voice.
 * Port of `components/agents/voice-note.tsx`.
 */
import { animate, isMotionValue, motion, useMotionTemplate, useMotionValue, type AnimationPlaybackControls, type MotionValue } from 'motion-v'
import { onBeforeUnmount, shallowRef, useTemplateRef, watch } from 'vue'
import { easeOut, pressSpring } from '../core/motion'
import { elementOf } from '../core/focusable'
import { useReducedMotion } from '../core/reduced-motion'
import Tooltip from '../controls/tooltip/Tooltip.vue'
import AgentIcon from './AgentIcon.vue'
import IconSwap from './IconSwap.vue'
import './agent-tokens.css'

const { level, maxDuration, disabled = false, labels } = defineProps<{
  /** Live input level from 0 to 1 while recording, as a number or a MotionValue. Without it the waveform idles softly. */
  level?: number | MotionValue<number>
  /** Stops recording and sends once it reaches this length, in seconds. Default: no limit */
  maxDuration?: number
  /** Blocks starting a recording. Default: false */
  disabled?: boolean
  /** Override any built-in string, e.g. for translation. */
  labels?: Partial<VoiceNoteMessages>
}>()
const emit = defineEmits<{
  /** Called when recording starts. Start your recorder here; the component never opens the microphone. */
  recordStart: []
  /** Called when the recording is thrown away, from the discard button or Escape. */
  discard: []
  /** Called with the recording's length in ms when it is sent. */
  send: [durationMs: number]
}>()
const t = (key: keyof VoiceNoteMessages) => labels?.[key] ?? voiceNoteMessages[key]
const reduce = useReducedMotion()

// Half the control's height: the mic's radius, and the bar's end caps.
const RADIUS = 20
// Enough to fill a wide bar; the oldest fade out at the left.
const BARS = 56
const SAMPLE_MS = 90
// One bar's width plus the gap after it, in px: how far the strip moves per sample.
const BAR_STEP = 5
// How far each sample moves toward the new level (0–1); lower is smoother.
const SMOOTHING = 0.6
// The newest bar grows to its height as it arrives.
const BAR_IN = { duration: 0.14, ease: easeOut }
const SENT_MS = 1200
// The bar's controls fade in as it opens and out as soon as it starts to close.
const CONTENT_IN = { duration: 0.2, ease: easeOut, delay: 0.08 }
const CONTENT_OUT = { duration: 0.1, ease: easeOut }
// The mic's icon fades in at the bar's centre as it folds, so the bar lands as the mic itself.
const ICON_IN = { duration: 0.16, ease: easeOut, delay: 0.06 }
// A visible bounce both ways, local because only this morph wants it.
// Opening overshoots about 6% (~11px a side on a 384px bar, inside OVERSHOOT).
const OPEN_BOUNCE = { type: 'spring', duration: 0.55, bounce: 0.34 } as const
// Closing squeezes past the mic's circle and pops back. Gentler than opening: the same bounce
// would pinch the 40px circle to a sliver.
const CLOSE_BOUNCE = { type: 'spring', duration: 0.5, bounce: 0.25 } as const
// Room (px) on each side for the open bounce to overshoot into: the bar rests this far inside a
// frame that is wider than the control.
const OVERSHOOT = 16
const BLINK = { duration: 1.2, ease: 'easeInOut', repeat: Number.POSITIVE_INFINITY } as const

type Sample = { id: number, value: number }
const emptyWave = (): Sample[] => Array.from({ length: BARS }, (_, id) => ({ id, value: 0 }))
function clock(ms: number) {
  const seconds = Math.floor(ms / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

const recording = shallowRef(false)
// The bar stays mounted while it folds away, after recording has stopped.
const barShown = shallowRef(false)
const sent = shallowRef(false)
const elapsed = shallowRef(0)
// Each sample keeps its id for life, so its bar keeps its height and moves with the strip
// instead of taking on its neighbour's height every tick.
const samples = shallowRef<Sample[]>(emptyWave())
let sampleId = BARS
let smoothed = 0
let startedAt = 0
// The strip slides left by one bar per sample, linearly, so the waveform scrolls continuously
// rather than stepping.
const scroll = useMotionValue(0)
let slide: AnimationPlaybackControls | undefined
let morph: AnimationPlaybackControls | undefined
const root = useTemplateRef<HTMLElement>('root')
const micRef = useTemplateRef<unknown>('mic')
const sendRef = useTemplateRef<unknown>('send')

// How far (px) the bar is clipped in from each side. At half the width less the radius it is
// exactly the mic's circle; at 0 it is the full bar. One spring drives it, so the bar opens to
// both sides at once without its width ever being animated.
const inset = useMotionValue(10_000)
const frameClip = useMotionTemplate`inset(0 ${inset}px round ${RADIUS}px)`
// The surface sits 1px inside the frame, so the same inset leaves a 1px ring of the frame
// showing: the border travels with the ends as they move.
const surfaceClip = useMotionTemplate`inset(0 ${inset}px round ${RADIUS - 1}px)`
// The frame is OVERSHOOT wider than the control on each side: open rests at OVERSHOOT, and
// closed is the mic's circle in the middle.
const closed = () => Math.max(0, (root.value?.offsetWidth ?? 0) / 2 + OVERSHOOT - RADIUS)
function start() {
  if (disabled || recording.value) return
  startedAt = performance.now()
  elapsed.value = 0
  samples.value = emptyWave()
  smoothed = 0
  sent.value = false
  const wasShown = barShown.value
  recording.value = true
  barShown.value = true
  emit('recordStart')
  morph?.stop()
  if (reduce.value) {
    inset.set(OVERSHOOT)
  } else {
    if (!wasShown) inset.set(closed())
    morph = animate(inset, OVERSHOOT, OPEN_BOUNCE)
  }
}

function fold() {
  morph?.stop()
  if (reduce.value) {
    inset.set(closed())
    barShown.value = false
    return
  }
  morph = animate(inset, closed(), {
    ...CLOSE_BOUNCE,
    // Settled on the mic's circle with the mic's icon in it: swap in the real button, which looks the same.
    onComplete: () => { barShown.value = false },
  })
}

function stop(send: boolean) {
  if (!recording.value) return
  recording.value = false
  fold()
  if (send) {
    emit('send', performance.now() - startedAt)
    sent.value = true
  } else {
    emit('discard')
  }
}

function onBarKey(event: KeyboardEvent) {
  if (event.key !== 'Escape') return
  event.preventDefault()
  stop(false)
}

// Sample the level into a rolling waveform and run the timer.
watch([recording, reduce], ([active, reduced], _, onCleanup) => {
  if (!active) return
  const timer = window.setInterval(() => {
    const input = level
    const raw = input === undefined ? 0.12 + Math.random() * 0.14 : isMotionValue(input) ? input.get() : input
    // A little smoothing, so neighbouring bars rise and fall together instead of spiking.
    smoothed += (Math.max(0, Math.min(1, raw)) - smoothed) * SMOOTHING
    const id = sampleId++
    samples.value = [...samples.value.slice(1), { id, value: smoothed }]
    // The new bar pushes the strip left by one slot: start it one slot to the right and slide
    // it home over the next sample's time.
    if (!reduced) {
      slide?.stop()
      scroll.set(BAR_STEP)
      slide = animate(scroll, 0, { duration: SAMPLE_MS / 1000, ease: 'linear' })
    }
    const now = performance.now() - startedAt
    elapsed.value = now
    // Reaching the limit sends, exactly as the send button would.
    if (maxDuration !== undefined && now >= maxDuration * 1000) stop(true)
  }, SAMPLE_MS)
  onCleanup(() => window.clearInterval(timer))
})

// Focus follows the control that took the mic's place, and comes back once the bar has landed
// and the mic is a button again.
watch(recording, (value) => { if (value) elementOf(sendRef.value)?.focus({ preventScroll: true }) }, { flush: 'post' })
watch(barShown, (value, previous) => { if (previous && !value) elementOf(micRef.value)?.focus({ preventScroll: true }) }, { flush: 'post' })

watch(sent, (value, _, onCleanup) => {
  if (!value) return
  const timer = window.setTimeout(() => { sent.value = false }, SENT_MS)
  onCleanup(() => window.clearTimeout(timer))
})

onBeforeUnmount(() => {
  morph?.stop()
  slide?.stop()
})
</script>

<template>
  <div ref="root" class="be-ag be-vn" :data-state="recording ? 'recording' : sent ? 'sent' : 'idle'">
    <span aria-live="polite" class="be-ag-sr">{{ recording ? t('recording') : sent ? t('sent') : '' }}</span>

    <Tooltip :content="barShown ? undefined : t('record')" side="top">
      <!-- The bar takes its place while open and lands back as an exact copy of it, so the swap either way is instant and invisible. -->
      <motion.button
        ref="mic" type="button" class="be-vn-mic" :data-sent="sent || undefined" :aria-label="t('record')" :disabled="disabled" :inert="barShown"
        :initial="false" :animate="{ opacity: barShown ? 0 : 1 }" :transition="{ duration: 0 }" :while-press="reduce ? undefined : { scale: 0.95 }"
        @click="start"
      >
        <IconSwap :id="sent ? 'sent' : 'mic'"><AgentIcon :name="sent ? 'Check' : 'Mic'" :size="16" /></IconSwap>
      </motion.button>
    </Tooltip>

    <!-- Wider than the control by OVERSHOOT each side, so the open bounce has room to swing past full width. With reduced motion the bar does not morph, so it fades instead. -->
    <motion.div
      v-if="barShown" class="be-vn-frame" :inert="!recording"
      :initial="reduce ? { opacity: 0 } : false" :animate="{ opacity: reduce && !recording ? 0 : 1 }" :transition="{ duration: reduce ? 0.15 : 0 }"
      :style="{ clipPath: frameClip, borderRadius: `${RADIUS}px` }" @keydown="onBarKey"
    >
      <motion.div class="be-vn-surface" :style="{ clipPath: surfaceClip, borderRadius: `${RADIUS - 1}px` }">
        <!-- Folding, the bar becomes the mic: its icon fades in at the centre. -->
        <motion.span
          aria-hidden="true" class="be-vn-icon" :data-sent="sent || undefined"
          :initial="{ opacity: 0 }" :animate="{ opacity: recording ? 0 : 1, transition: recording ? CONTENT_OUT : ICON_IN }"
        ><AgentIcon :name="sent ? 'Check' : 'Mic'" :size="16" /></motion.span>
        <!-- The visible bar starts OVERSHOOT in from the surface's edge. -->
        <motion.div class="be-vn-bar" :initial="{ opacity: 0 }" :animate="{ opacity: recording ? 1 : 0, transition: recording ? CONTENT_IN : CONTENT_OUT }">
          <Tooltip :content="t('discard')" side="top">
            <motion.button type="button" class="be-vn-discard" :aria-label="t('discard')" :while-press="reduce ? undefined : { scale: 0.95 }" :transition="pressSpring" @click="stop(false)">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M10 11v6" /><path d="M14 11v6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" /><path d="M3 6h18" /><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg>
            </motion.button>
          </Tooltip>

          <span aria-hidden="true" class="be-vn-time">
            <motion.span class="be-vn-dot" :animate="reduce ? undefined : { opacity: [1, 0.35, 1] }" :transition="BLINK" />
            {{ clock(elapsed) }}
          </span>

          <!-- Newest sample on the right. The strip scrolls left as a whole and each bar keeps its height; only the newest bar grows in. Bars scale, they never resize, and the oldest fade out at the left edge instead of being cut off. -->
          <span aria-hidden="true" class="be-vn-wave">
            <motion.span class="be-vn-strip" :style="{ x: scroll }">
              <motion.span
                v-for="sample in samples" :key="sample.id" class="be-vn-sample"
                :initial="sample.id >= BARS && !reduce ? { scaleY: 0.12 } : false" :animate="{ scaleY: Math.max(0.12, sample.value) }" :transition="BAR_IN"
              />
            </motion.span>
          </span>

          <Tooltip :content="t('send')" side="top">
            <motion.button ref="send" type="button" class="be-vn-send" :aria-label="t('send')" :while-press="reduce ? undefined : { scale: 0.95 }" :transition="pressSpring" @click="stop(true)">
              <AgentIcon name="ArrowUp" :size="16" />
            </motion.button>
          </Tooltip>
        </motion.div>
      </motion.div>
    </motion.div>
  </div>
</template>

<style scoped>
.be-vn { position: relative; display: flex; height: 2.5rem; width: 100%; justify-content: center; }
.be-vn-mic { display: grid; width: 2.5rem; height: 2.5rem; flex-shrink: 0; place-items: center; box-sizing: border-box; padding: 0; border: 1px solid var(--beui-border); border-radius: 9999px; background: var(--beui-background); color: var(--beui-muted-foreground); outline: none; cursor: pointer; transition: color .15s cubic-bezier(.4, 0, .2, 1); }
.be-vn-mic:hover { color: var(--beui-foreground); }
.be-vn-mic:focus-visible { box-shadow: 0 0 0 2px var(--beui-ring); }
.be-vn-mic:disabled { pointer-events: none; opacity: .5; }
.be-vn-mic[data-sent], .be-vn-mic[data-sent]:hover, .be-vn-icon[data-sent] { color: var(--ag-green-500); }
.be-vn-frame { position: absolute; top: 0; bottom: 0; left: -1rem; right: -1rem; box-sizing: border-box; padding: 1px; background: var(--beui-border); }
.be-vn-surface { position: relative; width: 100%; height: 100%; background: var(--beui-background); }
.be-vn-icon { pointer-events: none; position: absolute; inset: 0; display: grid; place-items: center; color: var(--beui-muted-foreground); }
.be-vn-bar { display: flex; width: 100%; height: 100%; box-sizing: border-box; align-items: center; gap: .5rem; padding: 0 19px; }
.be-vn-discard, .be-vn-send { display: grid; width: 2rem; height: 2rem; flex-shrink: 0; place-items: center; padding: 0; border: 0; border-radius: 9999px; outline: none; cursor: pointer; transition: color .15s cubic-bezier(.4, 0, .2, 1), background-color .15s cubic-bezier(.4, 0, .2, 1); }
.be-vn-discard { background: transparent; color: var(--beui-muted-foreground); }
.be-vn-discard:hover { background: color-mix(in oklab, var(--beui-foreground) 6%, transparent); color: var(--ag-rose-500); }
.be-vn-discard:focus-visible { box-shadow: 0 0 0 2px var(--beui-ring); }
.be-vn-send { background: var(--beui-primary); color: var(--beui-primary-foreground); }
.be-vn-send:hover { background: color-mix(in oklab, var(--beui-primary) 90%, transparent); }
.be-vn-send:focus-visible { box-shadow: 0 0 0 2px var(--beui-background), 0 0 0 4px var(--beui-ring); }
.be-vn-time { display: flex; flex-shrink: 0; align-items: center; gap: .375rem; font-family: var(--font-mono, ui-monospace, monospace); font-size: .75rem; line-height: 1rem; font-variant-numeric: tabular-nums; color: var(--beui-foreground); }
.be-vn-dot { width: .375rem; height: .375rem; border-radius: 9999px; background: var(--ag-rose-500); }
.be-vn-wave { display: flex; height: 1.5rem; min-width: 0; flex: 1; align-items: center; justify-content: flex-end; overflow: hidden; mask-image: linear-gradient(to right, transparent, black 28px); }
.be-vn-strip { display: flex; height: 100%; flex-shrink: 0; align-items: center; gap: 2px; }
.be-vn-sample { height: 100%; width: 3px; flex-shrink: 0; transform-origin: center; border-radius: 9999px; background: color-mix(in oklab, var(--beui-foreground) 70%, transparent); }
</style>
