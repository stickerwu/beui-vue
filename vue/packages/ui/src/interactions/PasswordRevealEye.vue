<script lang="ts">
/** One caret move in the field: where it sits, and a count of moves. */
export interface CaretMove {
  /** How far along the text the caret sits, 0 at the start to 1 at the end. */
  ratio: number
  /** Bumps on every move, so a move to the same spot still counts. */
  tick: number
}
</script>

<script setup lang="ts">
/**
 * The eye on the show/hide button. Hiding drops the upper lid shut and fans out lashes; showing
 * springs it open and the pupil pops back. While open the pupil follows the pointer, and glances at
 * the text as the caret moves.
 */
import { motion, useMotionValue, useSpring } from 'motion-v'
import { computed, useTemplateRef, watch } from 'vue'
import { useMountedMedia } from '../core/mounted-media'
import { easeOut, mouseSpring } from '../core/motion'
import { useReducedMotion } from '../core/reduced-motion'

const props = defineProps<{
  /** Whether the password shows, so the eye is open. */
  visible: boolean
  /** The latest caret move in the field, or null before any. */
  caret: CaretMove | null
}>()

// The lids morph between open and shut on an underdamped spring, so the eye snaps open with a little
// overshoot instead of easing like a fade.
const LID_SPRING = { type: 'spring', stiffness: 480, damping: 17, mass: 0.6 } as const
const PUPIL_SPRING = { type: 'spring', stiffness: 600, damping: 14, mass: 0.5 } as const
// How far the pupil can look from center, in units of the 24-unit icon: wider than tall, so it stays
// inside the almond. It reaches the edge once the pointer is LOOK_REACH px away; closer in, it looks
// proportionally less.
const LOOK_X = 2.8
const LOOK_Y = 1.6
const LOOK_REACH = 160
const BURST = { duration: 0.2, ease: easeOut } as const
const QUICK = { duration: 0.12, ease: easeOut } as const
const FADE = { duration: 0.15, ease: easeOut } as const
const INSTANT = { duration: 0 } as const
// Eye lids as matching cubic curves, so `d` morphs point for point. Open is a full almond (about 14
// of 24 units tall, so it reads as an eye at icon size); shut drops the upper lid onto the lower one
// as a closed-eye arc.
const LID_UPPER_OPEN = 'M1.5 12C5 2.5 19 2.5 22.5 12'
const LID_LOWER_OPEN = 'M1.5 12C5 21.5 19 21.5 22.5 12'
const LID_SHUT = 'M1.5 12C5 17 19 17 22.5 12'
// Lashes fan down from the shut lid, left to right.
const LASHES = ['M6 15.3 4.6 17.8', 'M12 16.8v2.8', 'M18 15.3 19.4 17.8']
const PUPIL_ORIGIN = { transformBox: 'fill-box', originX: 0.5, originY: 0.5 } as const

const reduce = useReducedMotion()
const hoverCapable = useMountedMedia('(hover: hover) and (pointer: fine)')
const svg = useTemplateRef<SVGSVGElement>('svg')
// Where the pupil wants to look, in icon units from center, and the springs that carry it there, so
// it trails the pointer like an eye.
const lookX = useMotionValue(0)
const lookY = useMotionValue(0)
const pupilX = useSpring(lookX, mouseSpring)
const pupilY = useSpring(lookY, mouseSpring)
const follow = computed(() => props.visible && !reduce.value)

// Mouse aware: while open, the pupil looks toward the pointer anywhere on the page, further the
// farther away it is. Touch has no hover to follow, so there the pupil rests centered.
watch([follow, hoverCapable], ([following, canHover], _, onCleanup) => {
  if (!following || !canHover) return
  const onMove = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return
    const box = svg.value?.getBoundingClientRect()
    if (!box) return
    const dx = event.clientX - (box.left + box.width / 2)
    const dy = event.clientY - (box.top + box.height / 2)
    const distance = Math.hypot(dx, dy)
    if (distance < 1) {
      lookX.set(0)
      lookY.set(0)
      return
    }
    const reach = Math.min(1, distance / LOOK_REACH)
    lookX.set((dx / distance) * LOOK_X * reach)
    lookY.set((dy / distance) * LOOK_Y * reach)
  }
  window.addEventListener('pointermove', onMove, { passive: true })
  onCleanup(() => window.removeEventListener('pointermove', onMove))
}, { immediate: true })

// Typing or moving the caret draws the eye to it, along the text to the left: far left with the
// caret at the start, nearly centered at the end.
watch(() => props.caret, (move) => {
  if (!follow.value || !move) return
  lookX.set(-LOOK_X + (LOOK_X - 0.6) * move.ratio)
  lookY.set(0)
})

// Shut, or with motion reduced, the pupil rests centered.
watch(follow, (following) => {
  if (following) return
  lookX.set(0)
  lookY.set(0)
}, { immediate: true })

const lid = computed(() => reduce.value ? INSTANT : LID_SPRING)
const pupil = computed(() => reduce.value
  ? { opacity: props.visible ? 1 : 0 }
  : props.visible ? { scale: 1, opacity: 1 } : { scale: 0, opacity: 0 })
const pupilTransition = computed(() => reduce.value
  ? { opacity: FADE }
  : props.visible
    ? { scale: { ...PUPIL_SPRING, delay: 0.08 }, opacity: { ...QUICK, delay: 0.08 } }
    : { scale: QUICK, opacity: QUICK })
function lash(index: number) {
  const animate = props.visible
    ? { pathLength: reduce.value ? 1 : 0, opacity: 0 }
    : { pathLength: 1, opacity: 1 }
  // Lashes fan out one by one once the lid has shut, and tuck away first on the way open.
  const transition = reduce.value
    ? { pathLength: INSTANT, opacity: FADE }
    : props.visible
      ? { pathLength: QUICK, opacity: QUICK }
      : { pathLength: { ...BURST, delay: 0.1 + index * 0.04 }, opacity: { ...QUICK, delay: 0.1 + index * 0.04 } }
  return { animate, transition }
}
</script>

<template>
  <svg ref="svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="be-password-eye">
    <!-- The upper lid falls onto the lower one, which sags a touch to meet it. -->
    <motion.path :initial="false" :animate="{ d: visible ? LID_UPPER_OPEN : LID_SHUT }" :transition="lid" />
    <motion.path :initial="false" :animate="{ d: visible ? LID_LOWER_OPEN : LID_SHUT }" :transition="lid" />
    <!-- The pupil shrinks away as the lid closes and pops back with a bounce. The group carries where
         it looks; the circle carries the pop. -->
    <motion.g :style="{ x: pupilX, y: pupilY }">
      <motion.circle cx="12" cy="12" r="3.4" :style="PUPIL_ORIGIN" :initial="false" :animate="pupil" :transition="pupilTransition" />
    </motion.g>
    <motion.path
      v-for="(d, index) in LASHES"
      :key="d"
      :d="d"
      :initial="false"
      :animate="lash(index).animate"
      :transition="lash(index).transition"
    />
  </svg>
</template>

<style scoped>
.be-password-eye { width: 18px; height: 18px; overflow: visible; }
</style>
