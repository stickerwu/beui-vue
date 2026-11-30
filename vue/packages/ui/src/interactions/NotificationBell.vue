<script lang="ts">
export const notificationBellMessages = {
  notifications: 'Notifications',
  unread: 'Notifications, {count} unread',
}
export type NotificationBellMessages = typeof notificationBellMessages
</script>

<script setup lang="ts">
import { AnimatePresence, motion, useAnimationControls } from 'motion-v'
import { computed, shallowRef, useAttrs, watch } from 'vue'
import { formatMessage } from '../blocks/messages'
import { easeIn, easeOut, pressSpring } from '../core/motion'
import { useReducedMotion } from '../core/reduced-motion'
import { notifySound } from '../sounds/notify'
import { tapSound } from '../sounds/tap'
import { useSound } from '../sounds/use-sound'
import DigitSwap from '../numeric/DigitSwap.vue'
import { runClick, splitClick, useControlled } from './count-shared'

/**
 * A bell for unread notifications. Each new one swings the bell from its top while the clapper lags
 * behind and ring waves pulse out on both sides; the badge pops in from the bell's shoulder, or bumps
 * and rolls its count if it is already showing. Pressing it clears the count: the badge shrinks back
 * into the bell and the bell gives a small nod.
 */
defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
  /** Play a chime when the count rises and a tap when the user clears it. Default: false. */
  sound?: boolean
  /** Unread count. */
  count?: number
  /** The initial unread count when uncontrolled. Default: 0 */
  defaultCount?: number
  /** Counts above this show as "9+". Default: 9 */
  max?: number
  /** Override any built-in string, e.g. for translation. */
  labels?: Partial<NotificationBellMessages>
}>(), { count: undefined, defaultCount: 0, max: 9 })
const emit = defineEmits<{
  /** Called with 0 when the bell is pressed, and with any count you set. */
  'update:count': [count: number]
}>()

const attrs = useAttrs()
const t = computed(() => ({ ...notificationBellMessages, ...props.labels }))
const reduce = useReducedMotion()
const soundOptions = { enabled: () => props.sound === true }
const playNotify = useSound(notifySound, soundOptions)
const playClear = useSound(tapSound, soundOptions)
const { value: count, set } = useControlled(() => props.count, props.defaultCount)

// React to every change of count, whoever made it. The counters move in the same update as the new
// number, so the motion starts together with it.
const rings = shallowRef(0)
const bumps = shallowRef(0)
const nods = shallowRef(0)
watch(count, (next, seen) => {
  if (next > seen) {
    playNotify()
    rings.value += 1
    if (seen > 0) bumps.value += 1
  } else if (next === 0) nods.value += 1
})

// Controls, not imperative animate(), so the components' own origins (the bell's top) apply to the swing.
const bell = useAnimationControls()
const clapper = useAnimationControls()
const badge = useAnimationControls()

// A bell's swing: wide at first, each pass a little smaller, settling at rest.
const SWING = [0, 18, -14, 10, -6, 3, 0]
// The clapper lags the bell, so it swings the other way.
const CLAPPER = [0, -2.5, 2.2, -1.4, 0.8, 0]
const RING = { duration: 0.8, ease: easeOut } as const
// Reading them: a small nod, as if the bell were acknowledged.
const NOD = [0, -7, 3, 0]
const NOD_TIMING = { duration: 0.4, ease: easeOut } as const
// A later notification bumps the badge that is already there.
const BUMP = { duration: 0.32, ease: easeOut } as const
// Ring waves pulse out on both sides as it swings.
const WAVE = { duration: 0.6, ease: easeOut, times: [0, 0.35, 1] }
const EXIT = { duration: 0.18, ease: easeIn } as const
const waveTransition = { ...WAVE, pathLength: { duration: 0.3, ease: easeOut } }

watch([rings, reduce], ([count, reduced], _, onCleanup) => {
  if (count === 0 || reduced) return
  bell.start({ rotate: SWING, transition: RING })
  clapper.start({ x: CLAPPER, transition: RING })
  onCleanup(() => { bell.stop(); clapper.stop() })
}, { flush: 'post' })
watch([bumps, reduce], ([count, reduced], _, onCleanup) => {
  if (count === 0 || reduced) return
  badge.start({ scale: [1, 1.25, 1], transition: BUMP })
  onCleanup(() => badge.stop())
}, { flush: 'post' })
watch([nods, reduce], ([count, reduced], _, onCleanup) => {
  if (count === 0 || reduced) return
  bell.start({ rotate: NOD, transition: NOD_TIMING })
  onCleanup(() => bell.stop())
}, { flush: 'post' })

const shown = computed(() => count.value > props.max ? `${props.max}+` : String(count.value))
const label = computed(() => count.value > 0 ? formatMessage(t.value.unread, { count: count.value }) : t.value.notifications)
// Pops out of the bell's shoulder, and shrinks back into it when read.
const badgeIn = computed(() => reduce.value ? { opacity: 0 } : { scale: 0, x: -6, y: 6, opacity: 0 })
const badgeOut = computed(() => reduce.value ? { opacity: 0, transition: EXIT } : { scale: 0, x: -6, y: 6, opacity: 0, transition: EXIT })
const badgeTransition = { ...pressSpring, opacity: { duration: 0.12, ease: easeOut } }

function press(event: MouseEvent) {
  runClick(splitClick(attrs).onClick, event)
  if (event.defaultPrevented || count.value === 0) return
  playClear()
  set(0)
  emit('update:count', 0)
}
</script>

<template>
  <motion.button
    type="button" class="be-bell" :aria-label="label" :while-press="reduce ? undefined : { scale: 0.92 }" :transition="pressSpring"
    v-bind="splitClick(attrs).rest" @click="press"
  >
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="be-bell-svg">
      <!-- The bell hangs from the middle of its top edge, so it swings from there. The motion elements in
           this SVG carry tabindex -1: Chrome would otherwise make them Tab stops. -->
      <motion.g tabindex="-1" :animate="bell" :style="{ transformBox: 'fill-box', originX: 0.5, originY: 0 }">
        <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
        <motion.path tabindex="-1" :animate="clapper" d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
      </motion.g>
      <!-- Ring waves, one each side, pulsing out as it swings. -->
      <g v-if="rings > 0 && !reduce" :key="rings">
        <motion.path tabindex="-1"
          d="M3.5 3.5A9 9 0 0 0 1.5 9" :initial="{ pathLength: 0, opacity: 0, x: 0 }"
          :animate="{ pathLength: 1, opacity: [0, 0.8, 0], x: -1.5 }" :transition="waveTransition"
        />
        <motion.path tabindex="-1"
          d="M20.5 3.5A9 9 0 0 1 22.5 9" :initial="{ pathLength: 0, opacity: 0, x: 0 }"
          :animate="{ pathLength: 1, opacity: [0, 0.8, 0], x: 1.5 }" :transition="waveTransition"
        />
      </g>
    </svg>
    <AnimatePresence :initial="false">
      <motion.span
        v-if="count > 0" key="badge" aria-hidden="true" class="be-bell-badge" :initial="badgeIn"
        :animate="{ scale: 1, x: 0, y: 0, opacity: 1 }" :exit="badgeOut" :transition="badgeTransition"
      >
        <motion.span :animate="badge" class="be-bell-count"><DigitSwap :value="shown" direction="up" /></motion.span>
      </motion.span>
    </AnimatePresence>
  </motion.button>
</template>

<style scoped>
.be-bell {
  position: relative; display: inline-flex; box-sizing: border-box; width: 2.5rem; height: 2.5rem; align-items: center; justify-content: center;
  border: 1px solid var(--beui-border); border-radius: 9999px; padding: 0; background: transparent; color: var(--beui-foreground);
  font: inherit; outline: none;
  transition: color 0.2s cubic-bezier(0.4, 0, 0.2, 1), background-color 0.2s cubic-bezier(0.4, 0, 0.2, 1), border-color 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}
@media (hover: hover) {
  .be-bell:hover { background: color-mix(in oklab, var(--beui-muted) 60%, transparent); }
}
.be-bell:focus-visible { box-shadow: 0 0 0 2px color-mix(in oklab, var(--beui-ring) 50%, transparent); }
.be-bell:disabled { pointer-events: none; opacity: 0.5; }
.be-bell-svg { width: 1.25rem; height: 1.25rem; overflow: visible; }
.be-bell-badge { position: absolute; top: -0.125rem; right: -0.125rem; transform-origin: bottom left; }
.be-bell-count {
  display: inline-flex; box-sizing: border-box; height: 18px; min-width: 18px; align-items: center; justify-content: center;
  border-radius: 9999px; background: var(--beui-destructive); padding: 0 0.25rem; color: white;
  font-size: 11px; line-height: 1; font-weight: 500; font-variant-numeric: tabular-nums; box-shadow: 0 0 0 2px var(--beui-background);
}
</style>
