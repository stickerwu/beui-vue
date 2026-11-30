<script lang="ts">
export type StatusIconStatus = 'idle' | 'syncing' | 'success' | 'warning' | 'error'

/** English defaults. Override per instance with `labels`. */
export const statusIconMessages = {
  idle: 'Idle',
  syncing: 'Syncing',
  success: 'Done',
  warning: 'Needs attention',
  error: 'Failed',
}
export type StatusIconMessages = typeof statusIconMessages
</script>

<script setup lang="ts">
/**
 * One status icon that morphs instead of swapping glyphs. Syncing turns an arc whose length breathes.
 * On success, warning or error the arc carries on from wherever it is and sweeps round to close the
 * ring, the ring fills in that state's colour with a small spring, and a white check, exclamation or
 * cross draws in. Going back to syncing empties it and the arc opens again. Idle is a faint ring.
 */
import { animate, motion, useMotionValue, type AnimationPlaybackControls } from 'motion-v'
import { computed, onBeforeUnmount, onMounted, watch } from 'vue'
import { easeInOut, easeOut, swapSpring } from '../core/motion'
import { useReducedMotion } from '../core/reduced-motion'

const props = withDefaults(defineProps<{
  /** Which state to show. The icon morphs from one state to the next. Default: "idle" */
  status?: StatusIconStatus
  /** Width and height in px. Default: 20 */
  size?: number
  /** Hides the icon from assistive technology, for when nearby text already says the status. Default: false */
  decorative?: boolean
  /** Override any built-in string, e.g. for translation. */
  labels?: Partial<StatusIconMessages>
}>(), { status: 'idle', size: 20, decorative: false })

// The arc turns like a wheel: syncing spins it up to a steady speed, and when the work settles it
// coasts on with the speed it had and eases to a stop at the top. Its length breathes while it
// turns, like a system spinner.
const SPEED = 420 // degrees per second at full spin
const SPIN_UP = { duration: 0.4, ease: easeOut } as const
// Coasting: an ease-out quad starts at twice its average speed, so a coast of COAST_S seconds over
// (speed × COAST_S / 2) degrees leaves at exactly the speed the wheel had and slows to rest. A full
// ring hides its angle, so the stop can be anywhere. The curve is easeOutQuad, local because its
// starting slope (2) is what makes the hand-off seamless.
const COAST_S = 0.42
const COAST_EASE = [0.5, 1, 0.89, 1] as const
const BREATH = { duration: 1.4, ease: easeInOut, repeat: Number.POSITIVE_INFINITY, repeatType: 'reverse' } as const
const ARC_SHORT = 0.16
const ARC_LONG = 0.62
// Settling is one motion, not three steps: the ring closes as the arc slows, the fill swells in
// while it finishes, and the mark draws as the fill lands.
const CLOSE = { type: 'spring', duration: 0.5, bounce: 0 } as const
const FILL = { ...swapSpring, delay: 0.1 } as const
const MARK_IN = { duration: 0.24, ease: easeOut, delay: 0.18 } as const
const OPEN = { duration: 0.3, ease: easeOut } as const
const OUT = { duration: 0.14, ease: easeOut } as const

const reduce = useReducedMotion()
const strings = computed(() => ({ ...statusIconMessages, ...props.labels }))
const syncing = computed(() => props.status === 'syncing')
const settled = computed(() => props.status === 'success' || props.status === 'warning' || props.status === 'error')

// The arc's angle, spin speed and length are driven by hand, so every change starts from where the
// arc really is and how fast it is really turning.
const rotate = useMotionValue(0)
const speed = useMotionValue(0)
const length = useMotionValue(settled.value ? 1 : ARC_SHORT)
const arcOpacity = useMotionValue(syncing.value || settled.value ? 1 : 0)
let running: AnimationPlaybackControls[] = []

// While spinning, the angle advances by the current speed every frame, so speeding up and slowing
// down are just changes to `speed`. The loop runs only while the wheel turns.
let spinning = false
let frameId = 0
let lastFrame = 0
function tick(now: number) {
  const delta = lastFrame ? now - lastFrame : 0
  lastFrame = now
  rotate.set(rotate.get() + (speed.get() * Math.min(delta, 50)) / 1000)
  frameId = requestAnimationFrame(tick)
}
function spin(on: boolean) {
  spinning = on
  if (on && !frameId) {
    lastFrame = 0
    frameId = requestAnimationFrame(tick)
  } else if (!on && frameId) {
    cancelAnimationFrame(frameId)
    frameId = 0
  }
}
function stopRunning() {
  for (const controls of running) controls.stop()
  running = []
}

// Bumped on every state change, so a step queued by an older state is dropped.
let session = 0

function run() {
  const mine = ++session
  stopRunning()
  const keep = (controls: AnimationPlaybackControls) => running.push(controls)

  // Hand the wheel's momentum to a coast that eases it to rest.
  const coast = () => {
    const velocity = spinning ? speed.get() : 0
    spin(false)
    speed.set(0)
    if (velocity <= 0) return
    keep(animate(rotate, rotate.get() + (velocity * COAST_S) / 2, { duration: COAST_S, ease: COAST_EASE }))
  }

  if (syncing.value) {
    keep(animate(arcOpacity, 1, OUT))
    if (reduce.value) {
      length.set(0.3)
      return
    }
    // Spin up from whatever speed it has, never from a standing jolt.
    speed.set(spinning ? speed.get() : Math.max(0, rotate.getVelocity()))
    spin(true)
    keep(animate(speed, SPEED, SPIN_UP))
    // Coming from a closed ring, the arc first opens to its short length, then starts breathing.
    keep(animate(length, ARC_SHORT, {
      ...OPEN,
      onComplete: () => {
        if (mine !== session) return
        keep(animate(length, [ARC_SHORT, ARC_LONG], BREATH))
      },
    }))
  } else if (settled.value) {
    keep(animate(arcOpacity, 1, OUT))
    if (reduce.value) {
      length.set(1)
      return
    }
    coast()
    keep(animate(length, 1, { ...CLOSE, velocity: length.getVelocity() }))
  } else {
    keep(animate(arcOpacity, 0, OUT))
    if (!reduce.value) coast()
  }
}

onMounted(run)
watch([syncing, settled, reduce], run)
onBeforeUnmount(() => {
  session++
  stopRunning()
  spin(false)
})

// A mark draws while its state is shown and fades away when it leaves.
const mark = (shown: boolean) => ({
  initial: false as const,
  animate: reduce.value ? { opacity: shown ? 1 : 0 } : { pathLength: shown ? 1 : 0, opacity: shown ? 1 : 0 },
  transition: reduce.value ? { duration: 0.12 } : shown ? MARK_IN : OUT,
})
const fill = computed(() => ({
  animate: reduce.value ? { opacity: settled.value ? 1 : 0 } : { opacity: settled.value ? 1 : 0, scale: settled.value ? 1 : 0.6 },
  transition: settled.value ? (reduce.value ? { duration: 0.15 } : FILL) : OUT,
}))
</script>

<template>
  <span
    class="be-status"
    :class="`be-status-${status}`"
    :data-status="status"
    :style="{ width: `${size}px`, height: `${size}px` }"
    :role="decorative ? undefined : 'img'"
    :aria-label="decorative ? undefined : strings[status]"
    :aria-hidden="decorative ? 'true' : undefined"
  >
    <!-- The arc gets an svg of its own and turns as a whole. An svg element's box is the full 24×24
         icon, so it spins round the true centre; a group inside one would turn round the centre of
         the arc's own bounding box, which moves as the arc changes length. -->
    <motion.svg aria-hidden="true" viewBox="0 0 24 24" fill="none" :style="{ rotate }" class="be-status-layer">
      <motion.circle
        cx="12"
        cy="12"
        r="9.5"
        path-length="1"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        transform="rotate(-90 12 12)"
        :style="{ pathLength: length, opacity: arcOpacity }"
      />
    </motion.svg>
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" class="be-status-layer">
      <!-- Idle: a faint ring. -->
      <motion.circle
        cx="12"
        cy="12"
        r="9.5"
        stroke="currentColor"
        stroke-width="2"
        :initial="false"
        :animate="{ opacity: status === 'idle' ? 0.9 : 0 }"
        :transition="OUT"
      />
      <!-- The fill: pops in once the ring has closed, from the icon's centre (a full circle's own box shares that centre). -->
      <motion.circle cx="12" cy="12" r="10.5" fill="currentColor" :initial="false" v-bind="fill" />
      <!-- Marks, drawn in white on the fill. -->
      <motion.path d="M7.8 12.3l2.8 2.8 5.6-5.8" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" v-bind="mark(status === 'success')" />
      <motion.path d="M12 7.4v5.2" stroke="white" stroke-width="2.2" stroke-linecap="round" v-bind="mark(status === 'warning')" />
      <motion.path d="M12 16.3v.01" stroke="white" stroke-width="2.6" stroke-linecap="round" v-bind="mark(status === 'warning')" />
      <motion.path d="M9.2 9.2l5.6 5.6M14.8 9.2l-5.6 5.6" stroke="white" stroke-width="2.2" stroke-linecap="round" v-bind="mark(status === 'error')" />
    </svg>
  </span>
</template>

<style scoped>
.be-status { display: inline-grid; flex-shrink: 0; place-items: center; transition: color .2s cubic-bezier(.4, 0, .2, 1); }
.be-status-idle { color: color-mix(in oklab, var(--beui-muted-foreground) 45%, transparent); }
.be-status-syncing { color: var(--beui-foreground); }
.be-status-success { color: oklch(69.6% 0.17 162.48); }
.be-status-warning { color: oklch(76.9% 0.188 70.08); }
.be-status-error { color: oklch(64.5% 0.246 16.439); }
/* Pointer events go to the icon's own box, so a click on it never focuses a motion svg shape (see MuteToggle) and a button around it still gets the press. */
.be-status-layer { grid-column-start: 1; grid-row-start: 1; width: 100%; height: 100%; overflow: visible; pointer-events: none; }
</style>
