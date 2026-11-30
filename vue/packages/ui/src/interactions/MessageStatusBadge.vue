<script setup lang="ts">
/** One round badge of MessageStatus: an optional progress ring, then a filled disc with a check. */
import { motion } from 'motion-v'
import { computed } from 'vue'
import { easeIn, easeOut, pressSpring } from '../core/motion'

const props = defineProps<{
  /** Show the filled disc with its check. */
  filled: boolean
  /** Draw the progress ring around it. */
  ring: boolean
  /** How far the ring has filled, 0 to 1. */
  progress: number
  /** Read: the badge takes the accent colour. */
  read: boolean
  /**
   * Seconds the read pop waits, so badges land one after the other. The colour changes on both badges
   * at once, as upstream renders it: its CSS transition delay goes through motion's style on the svg,
   * which keeps the first value (0s) on beui.dev, so both badges recolour together there too.
   */
  delay: number
  /** Drop movement, keep fades. */
  reduce: boolean
}>()

const FADE = { duration: 0.16, ease: easeOut } as const
const QUICK_OUT = { duration: 0.12, ease: easeIn } as const
// While it sends the ring creeps toward full and never quite gets there.
const PROGRESS = { duration: 2.4, ease: easeOut } as const
// On send the ring closes, then the badge fills and the check draws.
const CLOSE = { duration: 0.18, ease: easeOut } as const
const FILL = { ...pressSpring, delay: 0.14 } as const
const DRAW = { duration: 0.24, ease: easeOut, delay: 0.24 } as const
const POP = { duration: 0.34, ease: easeOut } as const
const INSTANT = { duration: 0 } as const
const CHECK = 'M6.4 10.3l2.4 2.4 4.8-5'

// Read: a small pop as the colour lands.
const pop = computed(() => props.read && !props.reduce ? { scale: [1, 1.16, 1] } : { scale: 1 })
const popTransition = computed(() => props.read ? { ...POP, delay: props.delay } : FADE)
// Each new send restarts the ring from empty.
const ringAnimation = computed(() => ({ pathLength: props.progress === 1 ? 1 : [0, props.progress] }))
const ringTransition = computed(() => props.reduce ? INSTANT : props.progress === 1 ? CLOSE : PROGRESS)
const disc = computed(() => ({ scale: props.filled || props.reduce ? 1 : 0, opacity: props.filled ? 1 : 0 }))
const discTransition = computed(() => props.filled ? { scale: props.reduce ? INSTANT : FILL, opacity: { ...FADE, delay: 0.14 } } : QUICK_OUT)
const checkTransition = computed(() => props.reduce ? INSTANT : props.filled ? DRAW : QUICK_OUT)
const discOrigin = { transformBox: 'fill-box', originX: 0.5, originY: 0.5 } as const
</script>

<template>
  <motion.svg
    viewBox="0 0 20 20"
    fill="none"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    class="be-message-badge"
    :data-read="read || undefined"
    :initial="false"
    :animate="pop"
    :transition="popTransition"
  >
    <template v-if="props.ring">
      <!-- The track, and the ring filling around it from the top. -->
      <motion.circle cx="10" cy="10" r="8" stroke="currentColor" :initial="false" :animate="{ opacity: filled ? 0 : 0.25 }" :transition="FADE" />
      <motion.circle cx="10" cy="10" r="8" stroke="currentColor" transform="rotate(-90 10 10)" :initial="{ pathLength: 0 }" :animate="ringAnimation" :transition="ringTransition" />
    </template>
    <motion.g :style="discOrigin" :initial="false" :animate="disc" :transition="discTransition">
      <!-- A halo in the page colour, so overlapping badges read as a stack. -->
      <circle cx="10" cy="10" r="11.5" class="be-message-badge-halo" />
      <circle cx="10" cy="10" r="9.5" fill="currentColor" />
      <motion.path :d="CHECK" class="be-message-badge-check" :initial="false" :animate="{ pathLength: filled ? 1 : 0 }" :transition="checkTransition" />
    </motion.g>
  </motion.svg>
</template>

<style scoped>
.be-message-badge { width: 1.25rem; height: 1.25rem; overflow: visible; color: var(--beui-muted-foreground); transition: color .3s cubic-bezier(.4, 0, .2, 1); }
.be-message-badge[data-read] { color: var(--beui-primary); }
.be-message-badge-halo { fill: var(--beui-background); }
.be-message-badge-check { stroke: var(--beui-background); }
</style>
