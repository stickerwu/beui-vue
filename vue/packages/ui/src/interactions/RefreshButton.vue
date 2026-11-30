<script lang="ts">
/** English defaults. Override per instance with `labels`. */
export const refreshButtonMessages = {
  refresh: 'Refresh',
  refreshing: 'Refreshing',
  updated: 'Updated',
}
export type RefreshButtonMessages = typeof refreshButtonMessages
</script>

<script setup lang="ts">
/**
 * A refresh that finishes cleanly. Pressing winds the arrows back, then they spin up from rest;
 * while it works the arrowhead tucks away and the arc breathes like a spinner. On finish the spin
 * coasts to land upright, the arc closes and the arrowhead clicks back in, then a check takes over
 * as Refresh morphs to Refreshing and Updated.
 */
import { animate, AnimatePresence, motion, useMotionValue, type AnimationPlaybackControls } from 'motion-v'
import { computed, onBeforeUnmount, shallowRef, watch } from 'vue'
import { easeIn, easeInOut, easeOut, pressSpring } from '../core/motion'
import { useReducedMotion } from '../core/reduced-motion'
import { tapSound } from '../sounds/tap'
import { selectSound } from '../sounds/select'
import { useSound } from '../sounds/use-sound'
import TextMorph from './TextMorph.vue'

const props = defineProps<{
  /** Play a tap on start and a tick when the update finishes. Default: false. */
  sound?: boolean
  /** Runs the refresh. Return a promise to keep spinning until it settles. */
  onRefresh?: () => unknown
  /** Override any built-in string, e.g. for translation. */
  labels?: Partial<RefreshButtonMessages>
}>()
const emit = defineEmits<{
  /** The native click, before the refresh starts. Call `preventDefault()` to skip it. */
  click: [event: MouseEvent]
}>()

type Phase = 'idle' | 'refreshing' | 'settling' | 'updated'

// Spins at least this long, so a quick refresh still reads as one.
const REFRESHING_MS = 1100
const UPDATED_MS = 1600
const EXIT = { duration: 0.14, ease: easeOut } as const
const FADE = { duration: 0.16, ease: easeOut } as const
const DRAW = { duration: 0.28, ease: easeOut, delay: 0.06 } as const
// A short pull back before it goes, like winding a cord.
const WIND = { angle: -40, duration: 0.18 } as const
// The first turn speeds up from rest; after that it turns evenly.
const SPIN_UP = { duration: 0.5, ease: easeIn } as const
const TURN_SECONDS = 0.6
// The spin coasts to a stop and lands upright.
const SETTLE = { duration: 0.65, ease: easeOut } as const
// While it works the arc breathes, long and short, like a spinner.
const BREATHE = { duration: 1.1, ease: easeInOut, repeat: Number.POSITIVE_INFINITY } as const
const INSTANT = { duration: 0 } as const

const t = computed(() => ({ ...refreshButtonMessages, ...props.labels }))
const reduce = useReducedMotion()
const soundOptions = { enabled: () => props.sound === true }
const playStart = useSound(tapSound, soundOptions)
const playUpdated = useSound(selectSound, soundOptions)
const phase = shallowRef<Phase>('idle')
const rotate = useMotionValue(0)
let waitTimer: ReturnType<typeof setTimeout> | undefined
let alive = true
onBeforeUnmount(() => {
  alive = false
  clearTimeout(waitTimer)
})

// Driven from the phase, so a parent re-render never restarts the spin.
watch([phase, reduce], ([current, reduced], [previous], onCleanup) => {
  if (current === 'refreshing' && !reduced) {
    let cancelled = false
    let spin: AnimationPlaybackControls | null = null
    const run = async () => {
      spin = animate(rotate, WIND.angle, { duration: WIND.duration, ease: easeOut })
      await spin
      if (cancelled) return
      spin = animate(rotate, 360, SPIN_UP)
      await spin
      if (cancelled) return
      spin = animate(rotate, [360, 720], { duration: TURN_SECONDS, ease: 'linear', repeat: Number.POSITIVE_INFINITY })
    }
    void run()
    onCleanup(() => {
      cancelled = true
      spin?.stop()
    })
    return
  }
  if (current === 'settling') {
    if (reduced) {
      phase.value = 'updated'
      return
    }
    // At least half a turn more, so the stop always reads as coasting.
    const target = Math.ceil((rotate.get() + 180) / 360) * 360
    const controls = animate(rotate, target, SETTLE)
    void controls.then(() => { if (phase.value === 'settling') phase.value = 'updated' })
    onCleanup(() => controls.stop())
    return
  }
  if (current === 'updated') {
    if (previous !== 'updated') playUpdated()
    const id = setTimeout(() => {
      rotate.set(0)
      phase.value = 'idle'
    }, UPDATED_MS)
    onCleanup(() => clearTimeout(id))
  }
}, { flush: 'post' })

async function refresh() {
  phase.value = 'refreshing'
  playStart()
  const started = Date.now()
  try {
    await props.onRefresh?.()
  } catch {
    if (alive) phase.value = 'idle'
    return
  }
  if (!alive) return
  const wait = Math.max(0, REFRESHING_MS - (Date.now() - started))
  waitTimer = setTimeout(() => { phase.value = 'settling' }, wait)
}

function onClick(event: MouseEvent) {
  emit('click', event)
  if (event.defaultPrevented || phase.value !== 'idle') return
  void refresh()
}

const working = computed(() => phase.value === 'refreshing' && !reduce.value)
const label = computed(() => phase.value === 'idle' ? t.value.refresh : phase.value === 'updated' ? t.value.updated : t.value.refreshing)
const faceInitial = (scale: number) => reduce.value ? { opacity: 0 } : { opacity: 0, scale }
const faceExit = computed(() => reduce.value ? { opacity: 0, transition: EXIT } : { opacity: 0, scale: 0.6, transition: EXIT })
const faceTransition = computed(() => reduce.value ? FADE : { scale: pressSpring, opacity: FADE })
const arc = computed(() => working.value ? { pathLength: [0.9, 0.3, 0.9] } : { pathLength: 1 })
const arcTransition = computed(() => working.value ? { ...BREATHE, delay: WIND.duration } : { duration: 0.3, ease: easeOut })
// The arrowhead tucks away while it spins and clicks back in at the end.
const head = computed(() => working.value ? { opacity: 0, scale: 0.4 } : { opacity: 1, scale: 1 })
const headTransition = computed(() => working.value
  ? { duration: 0.14, ease: easeIn, delay: WIND.duration }
  : { scale: { ...pressSpring, delay: 0.3 }, opacity: { ...FADE, delay: 0.3 } })
const headOrigin = { transformBox: 'fill-box', originX: 1, originY: 1 } as const
</script>

<template>
  <motion.button
    type="button"
    class="be-refresh-button"
    :data-phase="phase"
    :aria-busy="phase === 'refreshing' || phase === 'settling' || undefined"
    :while-press="reduce || phase !== 'idle' ? undefined : { scale: 0.95 }"
    :transition="pressSpring"
    @click="onClick"
  >
    <span class="be-refresh-button-icon">
      <AnimatePresence :initial="false">
        <motion.svg
          v-if="phase === 'updated'"
          key="updated"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.5"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
          class="be-refresh-button-face"
          :initial="faceInitial(0.5)"
          :animate="{ opacity: 1, scale: 1 }"
          :exit="faceExit"
          :transition="faceTransition"
        >
          <motion.path d="M4.5 12.5l5 5L19.5 7" :initial="{ pathLength: reduce ? 1 : 0 }" :animate="{ pathLength: 1 }" :transition="reduce ? INSTANT : DRAW" />
        </motion.svg>
        <motion.svg
          v-else
          key="arrows"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
          class="be-refresh-button-face"
          :style="{ rotate }"
          :initial="faceInitial(0.6)"
          :animate="{ opacity: 1, scale: 1 }"
          :exit="faceExit"
          :transition="faceTransition"
        >
          <motion.path d="M21 12a9 9 0 1 1-2.64-6.36L21 8" :initial="false" :animate="arc" :transition="arcTransition" />
          <motion.path d="M21 3v5h-5" :style="headOrigin" :initial="false" :animate="head" :transition="headTransition" />
        </motion.svg>
      </AnimatePresence>
    </span>
    <span class="be-refresh-button-label"><TextMorph>{{ label }}</TextMorph></span>
  </motion.button>
</template>

<style scoped>
.be-refresh-button { display: inline-flex; box-sizing: border-box; height: 2.25rem; align-items: center; padding: 0 .625rem 0 .75rem; border: 1px solid var(--beui-border); border-radius: 9999px; background: transparent; color: var(--beui-foreground); font: inherit; font-size: .875rem; font-weight: 500; line-height: 1.25rem; cursor: pointer; outline: none; transition: color .2s cubic-bezier(.4, 0, .2, 1), background-color .2s cubic-bezier(.4, 0, .2, 1), border-color .2s cubic-bezier(.4, 0, .2, 1); }
@media (hover: hover) { .be-refresh-button[data-phase=idle]:hover { background: color-mix(in oklab, var(--beui-muted) 60%, transparent); } }
.be-refresh-button[data-phase=updated] { border-color: color-mix(in oklab, var(--beui-primary) 30%, transparent); background: color-mix(in oklab, var(--beui-primary) 10%, transparent); color: var(--beui-primary); }
.be-refresh-button:is([data-phase=refreshing], [data-phase=settling]) { color: var(--beui-muted-foreground); }
.be-refresh-button:focus-visible { box-shadow: 0 0 0 2px color-mix(in oklab, var(--beui-ring) 50%, transparent); }
.be-refresh-button:disabled { pointer-events: none; opacity: .5; }
.be-refresh-button-icon { position: relative; display: inline-flex; width: 1rem; height: 1rem; flex-shrink: 0; }
.be-refresh-button-face { position: absolute; inset: 0; width: 1rem; height: 1rem; }
.be-refresh-button-label { padding: 0 .375rem; }
</style>
