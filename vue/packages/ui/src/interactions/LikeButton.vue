<script lang="ts">
export const likeButtonMessages = {
  like: 'Like',
}
export type LikeButtonMessages = typeof likeButtonMessages
</script>

<script setup lang="ts">
import { motion } from 'motion-v'
import { computed, shallowRef, useAttrs } from 'vue'
import { easeOut, pressSpring } from '../core/motion'
import { useReducedMotion } from '../core/reduced-motion'
import { tapSound } from '../sounds/tap'
import { useSound } from '../sounds/use-sound'
import DigitSwap from '../numeric/DigitSwap.vue'
import CountIcon from './CountIcon.vue'
import { runClick, splitClick, useControlled } from './count-shared'

/**
 * A heart toggle. Liking dips the heart, blooms its fill out from the centre and throws a ring of
 * sparks while the count rolls up; unliking drains the fill back to the centre.
 */
defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
  /** Play a pitched tap on like or unlike. Default: false. */
  sound?: boolean
  /** Whether the viewer has liked it, for controlled use. */
  liked?: boolean
  /** Whether it starts liked when uncontrolled. Default: false */
  defaultLiked?: boolean
  /** Likes from everyone else. The viewer's own like is added on top. */
  count?: number
  /** Override any built-in string, e.g. for translation. */
  labels?: Partial<LikeButtonMessages>
}>(), { liked: undefined, defaultLiked: false, count: undefined })
const emit = defineEmits<{
  /** Called with the new state when the button is pressed. */
  'update:liked': [liked: boolean]
}>()

const attrs = useAttrs()
const t = computed(() => ({ ...likeButtonMessages, ...props.labels }))
const reduce = useReducedMotion()
const soundOptions = { enabled: () => props.sound === true }
const playTap = useSound(tapSound, soundOptions)
const { value: liked, set } = useControlled(() => props.liked, props.defaultLiked)
// Each like gets its own burst; 0 means none has played yet.
const burst = shallowRef(0)

// Eight sparks at even angles, alternating near and far so the burst reads as
// a ring with depth rather than a flat star.
const SPARKS = Array.from({ length: 8 }, (_, index) => {
  const angle = (index / 8) * Math.PI * 2 - Math.PI / 2
  const far = index % 2 === 0
  const distance = far ? 15 : 11
  return { id: index, x: Math.cos(angle) * distance, y: Math.sin(angle) * distance, far, delay: far ? 0.04 : 0.07 }
})
const BLOOM = { duration: 0.32, ease: easeOut } as const
const DRAIN = { duration: 0.18, ease: easeOut } as const
const SPARK = { duration: 0.42, ease: easeOut } as const
const RING = { duration: 0.4, ease: easeOut } as const

// A quick dip on like, sprung back: the heart "takes" the press. No remount,
// so the fill below keeps its own bloom.
const dip = computed(() => ({ scale: liked.value && !reduce.value ? [0.7, 1] : 1 }))
const fill = computed(() => ({ clipPath: liked.value ? 'circle(75% at 50% 55%)' : 'circle(0% at 50% 55%)' }))
const fillTransition = computed(() => reduce.value ? { duration: 0 } : liked.value ? BLOOM : DRAIN)

function press(event: MouseEvent) {
  runClick(splitClick(attrs).onClick, event)
  if (event.defaultPrevented) return
  const next = !liked.value
  playTap({ pitch: next ? 1.2 : 0.85 })
  set(next)
  if (next) burst.value += 1
  emit('update:liked', next)
}
</script>

<template>
  <button
    type="button" class="be-like" :class="{ 'is-liked': liked }" :aria-pressed="liked" :aria-label="t.like"
    v-bind="splitClick(attrs).rest" @click="press"
  >
    <span class="be-like-icon">
      <span v-if="burst > 0 && !reduce" :key="burst" aria-hidden="true" class="be-like-burst">
        <motion.span class="be-like-ring" :initial="{ opacity: 1, scale: 0.3 }" :animate="{ opacity: 0, scale: 1.9 }" :transition="RING" />
        <motion.span
          v-for="spark in SPARKS" :key="spark.id" class="be-like-spark" :class="spark.far ? 'is-far' : 'is-near'"
          :style="{ translate: '-50% -50%' }" :initial="{ opacity: 0, x: 0, y: 0 }"
          :animate="{ opacity: [0, 1, 0], x: spark.x, y: spark.y }" :transition="{ ...SPARK, delay: spark.delay }"
        />
      </span>
      <motion.span aria-hidden="true" class="be-like-heart" :initial="false" :animate="dip" :transition="pressSpring">
        <CountIcon name="Heart" :size="16" />
        <motion.span class="be-like-fill" :initial="false" :animate="fill" :transition="fillTransition">
          <CountIcon name="Heart" :size="16" class="be-like-solid" />
        </motion.span>
      </motion.span>
    </span>
    <DigitSwap v-if="count !== undefined" :value="count + (liked ? 1 : 0)" :direction="liked ? 'up' : 'down'" />
  </button>
</template>

<style scoped>
.be-like {
  --like-rose: oklch(64.5% 0.246 16.439);
  display: inline-flex; box-sizing: border-box; height: 2rem; align-items: center; gap: 0.375rem;
  border: 0; border-radius: 9999px; padding: 0 0.625rem; background: transparent; color: var(--beui-muted-foreground);
  font: inherit; font-size: 0.875rem; line-height: 1.25rem; font-variant-numeric: tabular-nums; outline: none;
  transition: color 0.2s cubic-bezier(0.4, 0, 0.2, 1), background-color 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}
@media (hover: hover) {
  .be-like:hover { background: color-mix(in oklab, var(--beui-muted) 60%, transparent); color: var(--beui-foreground); }
}
.be-like:focus-visible { box-shadow: 0 0 0 2px color-mix(in oklab, var(--beui-ring) 50%, transparent); }
.be-like:disabled { pointer-events: none; opacity: 0.5; }
.be-like.is-liked, .be-like.is-liked:hover { color: var(--like-rose); }
.be-like-icon { position: relative; display: inline-flex; width: 1rem; height: 1rem; align-items: center; justify-content: center; }
.be-like-burst { pointer-events: none; position: absolute; inset: 0; }
.be-like-ring { position: absolute; inset: 0; box-sizing: border-box; border: 2px solid color-mix(in oklab, var(--like-rose) 70%, transparent); border-radius: 9999px; }
.be-like-spark { position: absolute; top: 50%; left: 50%; border-radius: 9999px; background: var(--like-rose); }
.be-like-spark.is-far { width: 0.25rem; height: 0.25rem; }
.be-like-spark.is-near { width: 3px; height: 3px; }
.be-like-heart { position: relative; display: inline-flex; }
.be-like-fill { position: absolute; inset: 0; display: inline-flex; }
.be-like-solid { fill: currentColor; }
</style>
