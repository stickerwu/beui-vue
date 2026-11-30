<script lang="ts">
/** English defaults. Override per instance with `labels`. */
export const downloadButtonMessages = {
  download: 'Download',
  downloading: 'Downloading',
  downloaded: 'Downloaded',
  progress: 'Download progress',
}
export type DownloadButtonMessages = typeof downloadButtonMessages
</script>

<script setup lang="ts">
/**
 * A download where the whole button is the progress bar. Colour sweeps across the pill with a bright
 * leading edge and drifting stripes, and the label and icon turn white exactly where the fill passes.
 * When it is done the pill folds into a round badge where a check pops in, then opens back into the
 * button as the colour drains away.
 */
import { animate, AnimatePresence, motion, useMotionTemplate, useMotionValue, useSpring, useTransform, type AnimationPlaybackControls } from 'motion-v'
import { computed, onBeforeUnmount, shallowRef, watch } from 'vue'
import { easeIn, easeInOut, easeOut, glideSpring, pressSpring, swapSpring } from '../core/motion'
import { useReducedMotion } from '../core/reduced-motion'
import { tapSound } from '../sounds/tap'
import { successSound } from '../sounds/success'
import { useSound } from '../sounds/use-sound'
import DownloadButtonFace from './DownloadButtonFace.vue'

defineOptions({ inheritAttrs: false })
const props = defineProps<{
  /** Play a tap on start and a chime on successful download. Default: false. */
  sound?: boolean
  /**
   * Runs the download. Call `report` with progress from 0 to 1 to move the fill; return a promise to
   * finish when it settles. Without it the fill runs on its own, as a demo.
   */
  onDownload?: (report: (progress: number) => void) => unknown
  /** Override any built-in string, e.g. for translation. */
  labels?: Partial<DownloadButtonMessages>
}>()
const emit = defineEmits<{
  /** The native click, before the download starts. Call `preventDefault()` to skip it. */
  click: [event: MouseEvent]
}>()

type Phase = 'idle' | 'downloading' | 'done'

// The pill, and the round badge it folds into when the download is done.
const WIDE = 192
const ROUND = 40
// The badge holds this long before it opens back into the button.
const DONE_MS = 1300
// Without onDownload, the fill runs over this long.
const DEMO_SECONDS = 2.4
// One stripe period, in px: the stripe layer slides this far per loop.
const STRIPE = 16
const EXIT = { duration: 0.14, ease: easeOut } as const
const FADE = { duration: 0.16, ease: easeOut } as const
// The check pops in a beat after the pill has folded.
const DRAW = { duration: 0.32, ease: easeOut, delay: 0.22 } as const
const POP = { ...pressSpring, delay: 0.18 } as const
// The stripes drift evenly; easing would make them pulse.
const DRIFT = { duration: 0.7, ease: 'linear', repeat: Number.POSITIVE_INFINITY } as const
const INSTANT = { duration: 0 } as const

const t = computed(() => ({ ...downloadButtonMessages, ...props.labels }))
const reduce = useReducedMotion()
const soundOptions = { enabled: () => props.sound === true }
const playStart = useSound(tapSound, soundOptions)
const playDone = useSound(successSound, soundOptions)
const phase = shallowRef<Phase>('idle')
const percent = shallowRef(0)

// Progress drives one value; a critically damped spring smooths uneven reports into a steady sweep,
// and the clip and the edge both read it. Reduced motion reads the raw value instead.
const target = useMotionValue(0)
const smooth = useSpring(target, glideSpring)
const progress = useTransform([target, smooth], ([raw, smoothed]: number[]) => reduce.value ? raw : smoothed)
const right = useTransform(progress, value => `${(1 - value) * 100}%`)
const clip = useMotionTemplate`inset(0 ${right} 0 0)`
// The leading edge rides the fill: a full-width layer whose right edge sits at the progress, moved
// by transform only.
const edgeX = useTransform(progress, value => `${(value - 1) * 100}%`)
const fillOpacity = useMotionValue(0)
let drain: AnimationPlaybackControls | null = null
let demo: AnimationPlaybackControls | null = null
let doneTimer: ReturnType<typeof setTimeout> | undefined
let alive = true
onBeforeUnmount(() => {
  alive = false
  clearTimeout(doneTimer)
  drain?.stop()
  demo?.stop()
})

function report(value: number) {
  if (!alive) return
  const clamped = Math.min(1, Math.max(0, value))
  target.set(clamped)
  percent.value = Math.round(clamped * 100)
}
function reset() {
  target.jump(0)
  smooth.jump(0)
  percent.value = 0
}

// Done: hold the badge, then open back into the button as the colour drains, and reset the fill
// under it once it is gone.
watch(phase, next => {
  clearTimeout(doneTimer)
  if (next !== 'done') return
  doneTimer = setTimeout(() => {
    phase.value = 'idle'
    const current = animate(fillOpacity, 0, { duration: 0.3, ease: easeOut })
    drain = current
    void current.then(() => {
      if (drain !== current) return
      drain = null
      reset()
    })
  }, DONE_MS)
})

async function start() {
  // A press during the drain stops it, so it cannot pull the new fill to 0.
  drain?.stop()
  drain = null
  reset()
  fillOpacity.set(1)
  phase.value = 'downloading'
  playStart()
  try {
    if (props.onDownload) await props.onDownload(report)
    else {
      demo = animate(0, 1, { duration: DEMO_SECONDS, ease: easeInOut, onUpdate: report })
      await demo
      demo = null
    }
  } catch {
    if (!alive) return
    fillOpacity.set(0)
    reset()
    phase.value = 'idle'
    return
  }
  if (!alive) return
  report(1)
  phase.value = 'done'
  playDone()
}

function onClick(event: MouseEvent) {
  emit('click', event)
  if (event.defaultPrevented || phase.value !== 'idle') return
  void start()
}

const done = computed(() => phase.value === 'done')
const label = computed(() => t.value[phase.value === 'idle' ? 'download' : phase.value === 'downloading' ? 'downloading' : 'downloaded'])
</script>

<template>
  <motion.button
    type="button"
    class="be-download-button"
    :data-phase="phase"
    :aria-busy="phase === 'downloading' || undefined"
    :aria-label="done ? t.downloaded : undefined"
    :while-press="reduce || phase !== 'idle' ? undefined : { scale: 0.96 }"
    :initial="false"
    :animate="{ width: done ? ROUND : WIDE }"
    :transition="{ width: reduce ? INSTANT : swapSpring, scale: pressSpring }"
    v-bind="$attrs"
    @click="onClick"
  >
    <DownloadButtonFace :phase="phase" :label="label" :percent="percent" :reduce="reduce" />

    <!-- The fill, clipped to the progress, with the white copy of the content on it. -->
    <motion.span aria-hidden="true" class="be-download-fill" :style="{ clipPath: clip, opacity: fillOpacity }">
      <!-- Fine stripes drifting through the fill while it works. -->
      <motion.span
        v-if="!reduce"
        class="be-download-stripes"
        :initial="false"
        :animate="phase === 'downloading' ? { x: [0, -STRIPE], opacity: 1 } : { x: 0, opacity: 0 }"
        :transition="phase === 'downloading' ? { x: DRIFT, opacity: FADE } : FADE"
      />
      <!-- The bright leading edge, riding the front of the fill. -->
      <motion.span class="be-download-edge-track" :style="{ x: edgeX }">
        <motion.span class="be-download-edge" :initial="false" :animate="{ opacity: phase === 'downloading' ? 1 : 0 }" :transition="FADE" />
      </motion.span>
      <span class="be-download-fill-face"><DownloadButtonFace :phase="phase" :label="label" :percent="percent" :reduce="reduce" on-fill /></span>
    </motion.span>

    <!-- The badge's check, popping in once the pill has folded. -->
    <AnimatePresence>
      <motion.svg
        v-if="done"
        key="check"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2.75"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        class="be-download-check"
        :initial="{ scale: reduce ? 1 : 0.4, opacity: 0 }"
        :animate="{ scale: 1, opacity: 1 }"
        :exit="{ scale: reduce ? 1 : 0.6, opacity: 0, transition: EXIT }"
        :transition="{ scale: reduce ? INSTANT : POP, opacity: { ...FADE, delay: reduce ? 0 : 0.16 } }"
      >
        <motion.path d="M4.5 12.5l5 5L19.5 7" :initial="{ pathLength: reduce ? 1 : 0 }" :animate="{ pathLength: 1 }" :transition="reduce ? INSTANT : DRAW" />
      </motion.svg>
    </AnimatePresence>

    <span
      v-if="phase === 'downloading'"
      role="progressbar"
      :aria-label="t.progress"
      :aria-valuemin="0"
      :aria-valuemax="100"
      :aria-valuenow="percent"
      class="be-download-sr"
    />
  </motion.button>
  <span aria-live="polite" class="be-download-sr">{{ done ? t.downloaded : '' }}</span>
</template>

<style scoped>
.be-download-button { position: relative; isolation: isolate; display: inline-flex; box-sizing: border-box; height: 2.5rem; align-items: center; justify-content: center; overflow: hidden; padding: 0; border: 1px solid var(--beui-border); border-radius: 9999px; background: var(--beui-background); color: var(--beui-foreground); font: inherit; font-size: .875rem; font-weight: 500; line-height: 1.25rem; cursor: pointer; outline: none; transition: color .2s cubic-bezier(.4, 0, .2, 1), background-color .2s cubic-bezier(.4, 0, .2, 1), border-color .2s cubic-bezier(.4, 0, .2, 1); }
@media (hover: hover) { .be-download-button[data-phase=idle]:hover { background: color-mix(in oklab, var(--beui-muted) 60%, transparent); } }
.be-download-button:focus-visible { box-shadow: 0 0 0 2px color-mix(in oklab, var(--beui-ring) 50%, transparent); }
.be-download-button:disabled { pointer-events: none; opacity: .5; }
.be-download-fill { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; overflow: hidden; background: var(--beui-primary); color: var(--beui-primary-foreground); }
.be-download-stripes { position: absolute; top: 0; bottom: 0; left: -1rem; right: -1rem; background-image: repeating-linear-gradient(-45deg, transparent 0 6px, color-mix(in oklab, currentColor 12%, transparent) 6px 8px); }
.be-download-edge-track { position: absolute; inset: 0; }
.be-download-edge { position: absolute; top: 0; bottom: 0; right: 0; width: 2.5rem; background-image: linear-gradient(to right in oklab, transparent, rgb(255 255 255 / 30%)); }
.be-download-fill-face { position: relative; }
.be-download-check { position: absolute; width: 1.25rem; height: 1.25rem; color: var(--beui-primary-foreground); }
.be-download-sr { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
</style>
