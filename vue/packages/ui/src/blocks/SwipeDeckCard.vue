<script setup lang="ts">
import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useSpring,
  useTransform,
  useVelocity,
  type MotionValue,
  type PanInfo,
} from 'motion-v'
import { computed, nextTick, onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { easeOut } from '../core/motion'
import { useReducedMotion } from '../core/reduced-motion'
import { poseScale, poseY, swipeDirection, type SwipeDeckExit, type SwipeDirection } from './swipe-deck'

/**
 * One card of `SwipeDeck`. It owns its drag motion values, its tilt and shear
 * springs and its exit animation; the deck owns the stack (`lean`, `catchUp`) and
 * decides which cards are present and which are leaving.
 */

const props = defineProps<{
  id: string
  /** Slot in the stack among the live cards. 0 is the top card. */
  depth: number
  /** Cards drawn in the stack, used for stacking order. */
  count: number
  threshold: number
  /** How far the top card has been dragged toward a swipe, 0 to 1. Shared by the stack. */
  lean: MotionValue<number>
  /** Depth the stack still has to travel after a swipe. Shared by the stack. */
  catchUp: MotionValue<number>
  /** Fade in on mount: a card joining the back of the stack. */
  fadeIn: boolean
  /** Fly in from this side on mount: an undone card. */
  enterFrom?: SwipeDirection
  /** The card was swiped and is animating out. The deck removes it on `gone`. */
  leaving: boolean
  /** How it leaves, when it left by a swipe. Without it the card only fades. */
  exit?: SwipeDeckExit
  /** Accessible name; set on the top card only. */
  label?: string
  leftLabel: string
  rightLabel: string
  className?: string
}>()

const emit = defineEmits<{
  release: [direction: SwipeDirection, velocity: { x: number, y: number }]
  gone: []
}>()

// Tilt follows the drag, about 7 degrees per 100px, up to a cap.
const ROTATE_PER_PX = 0.07
const MAX_ROTATE = 20
// A thrown card keeps its release speed: a soft spring aimed well past the
// edge, faded out over EXIT_DURATION and removed then, so it never settles.
const FLING = { type: 'spring', stiffness: 180, damping: 30, mass: 0.6 } as const
const EXIT_DURATION = 0.3
// Far enough out that an undone card enters from beyond the deck's edge.
const OFFSCREEN = 1.4
// The card body is elastic: the tilt trails the drag on an underdamped spring,
// and the card shears against fast moves, so it wobbles when the pointer stops
// or changes direction. About half critical damping.
const WOBBLE = { stiffness: 260, damping: 12, mass: 0.6 } as const
// Drag speed (px/s) that reaches the full shear, and the shear there (deg).
const SHEAR_SPEED = 1800
const MAX_SHEAR = 7
// A card let go early, or undone, springs home and overshoots once.
const SPRING_BACK = { type: 'spring', stiffness: 320, damping: 16, mass: 0.8 } as const
// Vertical drag rubber-bands: the card gives less the further it is pulled and
// never travels more than this (px). Only the vertical axis is constrained.
const MAX_LIFT = 90
const LIFT_CONSTRAINTS = { top: -MAX_LIFT, bottom: MAX_LIFT }
const LIFT_ELASTIC = { top: 0.5, bottom: 0.5 }
// Freezes a leaving card's depth pose: clamped to the front whatever the shared
// lean and catch-up values do while the next card settles.
const FROZEN = -1e6

const reduce = useReducedMotion()
const frame = useTemplateRef<{ $el?: HTMLElement } | HTMLElement>('frame')
const x = useMotionValue(0)
const y = useMotionValue(0)
// Born invisible when it is about to fade or fly in, so the first paint never flashes it.
const opacity = useMotionValue(props.enterFrom || props.fadeIn ? 0 : 1)
const slot = useMotionValue(props.depth)

let running: Array<{ stop: () => void }> = []
// +1 when grabbed on the top half, -1 on the bottom, so the card swings around
// the pointer like a held card instead of always the same way.
let grab = 1

const isTop = computed(() => props.depth === 0 && !props.leaving)
let active = isTop.value

function frameElement() {
  const reference = frame.value
  return reference instanceof HTMLElement ? reference : reference?.$el
}

function stop() {
  for (const animation of running) animation.stop()
  running = []
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

const effective = useTransform(() => Math.max(0, slot.get() - props.lean.get() - props.catchUp.get()))
const scale = useTransform(() => poseScale(effective.get()))
const offsetY = useTransform(() => poseY(effective.get()))
const tilt = useTransform(() => (reduce.value ? 0 : clamp(x.get() * ROTATE_PER_PX * grab, -MAX_ROTATE, MAX_ROTATE)))
const rotate = useSpring(tilt, WOBBLE)
// The far half of the card trails the half you hold, like a soft sheet.
const xVelocity = useVelocity(x)
const shear = useTransform(() => (reduce.value ? 0 : -clamp(xVelocity.get() / SHEAR_SPEED, -1, 1) * MAX_SHEAR * grab))
const skewX = useSpring(shear, WOBBLE)
const ramp = (value: number, from: number, to: number) => clamp((value - from) / (to - from), 0, 1)
const likeStamp = useTransform(() => ramp(x.get(), props.threshold * 0.25, props.threshold))
const passStamp = useTransform(() => ramp(-x.get(), props.threshold * 0.25, props.threshold))

useMotionValueEvent(x, 'change', (latest) => {
  if (active) props.lean.set(Math.min(1, Math.abs(latest) / props.threshold))
})

// Runs in the render that changes the card's role, before the next frame is drawn.
watch(
  () => [isTop.value, props.leaving, props.depth] as const,
  ([top, leaving, depth]) => {
    const was = active
    active = top
    // A card that becomes the top one owns the lean from where it stands: 0 for
    // the next card up, still far out for one undone mid-throw.
    if (top && !was) props.lean.set(Math.min(1, Math.abs(x.get()) / props.threshold))
    slot.set(leaving ? FROZEN : depth)
  },
  { flush: 'sync', immediate: true },
)

// Entrance: an undone card flies back in from the side it left, and a card
// joining the back of the stack fades in. Runs once, on mount.
onMounted(() => {
  const width = frameElement()?.offsetWidth ?? 0
  if (props.enterFrom && !reduce.value) {
    x.set((props.enterFrom === 'right' ? 1 : -1) * width * OFFSCREEN)
    opacity.set(0)
    if (props.depth === 0) props.lean.set(1)
    running = [animate(x, 0, SPRING_BACK), animate(opacity, 1, { duration: EXIT_DURATION, ease: easeOut })]
  } else if (props.enterFrom || props.fadeIn) {
    opacity.set(0)
    running = [animate(opacity, 1, { duration: 0.2, ease: easeOut })]
  }
})

function finish() {
  // An undo that arrived first has already brought the card back.
  if (!props.leaving) return
  stop()
  emit('gone')
}

// Exit: a swiped card is thrown off along its release speed, anything else
// fades. Undo before it finishes brings it straight back.
watch(
  () => props.leaving,
  (leaving, was) => {
    if (leaving) {
      stop()
      const exit = props.exit
      if (!exit || reduce.value) {
        running = [animate(opacity, 0, { duration: 0.15, ease: easeOut, onComplete: finish })]
        return
      }
      const width = frameElement()?.offsetWidth ?? 300
      const sign = exit.direction === 'right' ? 1 : -1
      // A button press has no release speed: throw at a flick's speed with a
      // little lift, as a flicked card would leave.
      running = [
        animate(x, sign * width * OFFSCREEN * 1.5, { ...FLING, velocity: exit.vx || sign * 900 }),
        animate(y, y.get() + (exit.vy ? exit.vy * 0.12 : -width * 0.08), { ...FLING, velocity: exit.vy }),
        animate(opacity, [1, 1, 0], { duration: EXIT_DURATION, times: [0, 0.5, 1], onComplete: finish }),
      ]
    } else if (was) {
      stop()
      if (reduce.value) {
        x.set(0)
        y.set(0)
        opacity.set(1)
        return
      }
      running = [
        animate(x, 0, SPRING_BACK),
        animate(y, 0, SPRING_BACK),
        animate(opacity, 1, { duration: 0.2, ease: easeOut }),
      ]
    }
  },
  { flush: 'post' },
)

// Read where the pointer lands before the drag starts, in viewport space, so
// the swing side is set before the first move.
function onPointerDown(event: PointerEvent) {
  if (!isTop.value) return
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  grab = event.clientY < rect.top + rect.height / 2 ? 1 : -1
}

async function onDragEnd(event: PointerEvent, info: PanInfo) {
  if (!isTop.value) return
  const vx = info.velocity.x
  const direction = swipeDirection(x.get(), vx, props.threshold)
  if (direction && event.type !== 'pointercancel') {
    emit('release', direction, { x: info.velocity.x, y: info.velocity.y })
    // A controlled parent can decline the swipe. If the same card is still on
    // top after the update, return it just like a drag below the threshold.
    await nextTick()
    if (!isTop.value || !frame.value) return
  }
  if (reduce.value) {
    x.set(0)
    y.set(0)
    return
  }
  running = [
    animate(x, 0, { ...SPRING_BACK, velocity: vx }),
    animate(y, 0, { ...SPRING_BACK, velocity: info.velocity.y }),
  ]
}

onBeforeUnmount(stop)
</script>

<template>
  <motion.div
    :aria-hidden="isTop ? undefined : true"
    :inert="isTop ? undefined : true"
    class="be-deck-slot"
    :style="{ scale, y: offsetY, zIndex: leaving ? count + 1 : count - depth }"
  >
    <!-- Consume the drag here. A native touch fling can swallow the first tap
         on Pass or Like after release, even with touch-action: none. -->
    <motion.div
      ref="frame"
      role="group"
      :aria-label="label"
      :tabindex="isTop ? 0 : undefined"
      :data-swipe-top="isTop ? '' : undefined"
      :drag="isTop"
      :drag-momentum="false"
      :drag-constraints="LIFT_CONSTRAINTS"
      :drag-elastic="LIFT_ELASTIC"
      class="be-deck-frame"
      :class="[{ 'is-top': isTop }, className]"
      :style="{ x, y, rotate, skewX, opacity }"
      @pointerdown="onPointerDown"
      @touchmove.prevent
      @drag-start="stop"
      @drag-end="onDragEnd"
    >
      <slot />
      <motion.span aria-hidden="true" class="be-deck-stamp is-like" :style="{ opacity: likeStamp }">{{ rightLabel }}</motion.span>
      <motion.span aria-hidden="true" class="be-deck-stamp is-pass" :style="{ opacity: passStamp }">{{ leftLabel }}</motion.span>
    </motion.div>
  </motion.div>
</template>

<style scoped>
.be-deck-slot { position: absolute; inset: 0; transform-origin: 50% 100%; }
.be-deck-frame {
  position: relative; box-sizing: border-box; width: 100%; height: 100%; overflow: hidden;
  border: 1px solid var(--beui-border); border-radius: 1rem; background: var(--beui-card);
}
.be-deck-frame.is-top {
  cursor: grab; touch-action: none;
  user-select: none; -webkit-user-select: none; -webkit-touch-callout: none;
}
.be-deck-frame.is-top:active { cursor: grabbing; }
.be-deck-frame:focus-visible { outline: none; box-shadow: inset 0 0 0 2px var(--beui-ring); }
.be-deck-stamp {
  position: absolute; top: 1rem; pointer-events: none; padding: .125rem .625rem; border: 2px solid; border-radius: 9999px;
  background: color-mix(in srgb, var(--beui-background) 90%, transparent);
  font-size: .75rem; line-height: 1rem; font-weight: 600; letter-spacing: .025em; text-transform: uppercase;
}
.be-deck-stamp.is-like { left: 1rem; transform: rotate(-12deg); color: var(--beui-success, oklch(59.6% .145 163.225)); border-color: var(--beui-success, oklch(59.6% .145 163.225)); }
.be-deck-stamp.is-pass { right: 1rem; transform: rotate(12deg); color: var(--beui-destructive); border-color: var(--beui-destructive); }
</style>
