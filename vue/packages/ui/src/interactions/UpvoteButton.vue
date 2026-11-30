<script lang="ts">
export const upvoteButtonMessages = {
  upvote: 'Upvote',
}
export type UpvoteButtonMessages = typeof upvoteButtonMessages
export type UpvoteButtonOrientation = 'vertical' | 'horizontal'
</script>

<script setup lang="ts">
import { AnimatePresence, motion } from 'motion-v'
import { computed, shallowRef, useAttrs } from 'vue'
import { easeOut, pressSpring, swapSpring } from '../core/motion'
import { useReducedMotion } from '../core/reduced-motion'
import { toggleOffSound, toggleOnSound } from '../sounds/toggle'
import { useSound } from '../sounds/use-sound'
import DigitSwap from '../numeric/DigitSwap.vue'
import CountIcon from './CountIcon.vue'
import { runClick, splitClick, useControlled } from './count-shared'

/**
 * A vote toggle where the vote rises through the button: the pill fills with colour from the bottom,
 * the arrow shoots out the top as a filled one rises in behind it, a +1 floats away and the count
 * rolls up. Taking the vote back drains the fill and runs it all downward.
 */
defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
  /** Play a rising or falling tone when voting or undoing a vote. Default: false. */
  sound?: boolean
  /** Whether the viewer has voted, for controlled use. */
  voted?: boolean
  /** Whether the viewer starts voted when uncontrolled. Default: false */
  defaultVoted?: boolean
  /** Votes from everyone else. The viewer's own vote is added on top. */
  count: number
  /** Stack the arrow above the count, or place them side by side. Default: "vertical" */
  orientation?: UpvoteButtonOrientation
  /** Override any built-in string, e.g. for translation. */
  labels?: Partial<UpvoteButtonMessages>
}>(), { voted: undefined, defaultVoted: false, orientation: 'vertical' })
const emit = defineEmits<{
  /** Called with the next state when the viewer votes or takes it back. */
  'update:voted': [voted: boolean]
}>()

const attrs = useAttrs()
const t = computed(() => ({ ...upvoteButtonMessages, ...props.labels }))
const reduce = useReducedMotion()
const soundOptions = { enabled: () => props.sound === true }
const playVote = useSound(toggleOnSound, soundOptions)
const playUnvote = useSound(toggleOffSound, soundOptions)
const { value: voted, set } = useControlled(() => props.voted, props.defaultVoted)
// Counts every toggle, so each one swaps the arrow; votes alone replay the +1.
const toggles = shallowRef(0)
const votes = shallowRef(0)
const vertical = computed(() => props.orientation === 'vertical')

const EXIT = { duration: 0.16, ease: easeOut } as const
// The fill rises like a level and drains a little faster than it rises.
const RISE = { duration: 0.34, ease: easeOut } as const
const DRAIN = { duration: 0.24, ease: easeOut } as const
const FLOAT = { duration: 0.6, ease: easeOut } as const

// The arrow travels through its slot: a vote sends the old arrow out the top as the new one rises in
// from below; taking it back runs the other way. The leaving arrow is kept from its last render, so
// its direction travels as `custom`.
type ArrowContext = { dir: number, reduce: boolean }
const ARROW_VARIANTS = {
  enter: ({ dir, reduce }: ArrowContext) => ({ y: reduce ? '0%' : `${dir * 110}%`, opacity: reduce ? 0 : 1 }),
  center: { y: '0%', opacity: 1 },
  exit: ({ dir, reduce }: ArrowContext) => ({ y: reduce ? '0%' : `${-dir * 110}%`, opacity: reduce ? 0 : 1, transition: EXIT }),
}
const custom = computed<ArrowContext>(() => ({ dir: voted.value ? 1 : -1, reduce: reduce.value }))
const fill = computed(() => ({ clipPath: voted.value ? 'inset(0% 0 0 0)' : 'inset(100% 0 0 0)' }))
const fillTransition = computed(() => reduce.value ? { duration: 0 } : voted.value ? RISE : DRAIN)

function press(event: MouseEvent) {
  runClick(splitClick(attrs).onClick, event)
  if (event.defaultPrevented) return
  const next = !voted.value
  if (next) playVote()
  else playUnvote()
  set(next)
  toggles.value += 1
  if (next) votes.value += 1
  emit('update:voted', next)
}
</script>

<template>
  <span class="be-upvote-wrap">
    <!-- The +1 floats above the button, outside its clipping. -->
    <AnimatePresence>
      <motion.span
        v-if="voted && votes > 0 && !reduce" :key="votes" aria-hidden="true" class="be-upvote-plus" :style="{ translate: '-50% 0' }"
        :initial="{ opacity: 0, y: 4 }" :animate="{ opacity: [0, 1, 0], y: -18 }" :exit="{ opacity: 0 }" :transition="FLOAT"
      >+1</motion.span>
    </AnimatePresence>
    <motion.button
      type="button" class="be-upvote" :class="[vertical ? 'is-vertical' : 'is-horizontal', { 'is-voted': voted }]"
      :aria-pressed="voted" :aria-label="t.upvote" :while-press="reduce ? undefined : { scale: 0.94 }" :transition="pressSpring"
      v-bind="splitClick(attrs).rest" @click="press"
    >
      <!-- The fill: rises from the bottom on a vote, drains back down. -->
      <motion.span aria-hidden="true" class="be-upvote-fill" :initial="false" :animate="fill" :transition="fillTransition" />
      <span aria-hidden="true" class="be-upvote-arrow">
        <AnimatePresence :initial="false" :custom="custom">
          <motion.span
            :key="toggles" class="be-upvote-arrow-face" :custom="custom" :variants="ARROW_VARIANTS" initial="enter" animate="center" exit="exit"
            :transition="swapSpring"
          >
            <CountIcon name="ArrowBigUp" :size="18" :class="{ 'be-upvote-solid': voted }" />
          </motion.span>
        </AnimatePresence>
      </span>
      <DigitSwap :value="count + (voted ? 1 : 0)" :direction="voted ? 'up' : 'down'" />
    </motion.button>
  </span>
</template>

<style scoped>
.be-upvote-wrap { position: relative; display: inline-flex; }
.be-upvote-plus {
  pointer-events: none; position: absolute; top: -0.25rem; left: 50%; font-size: 0.75rem; line-height: 1rem; font-weight: 500;
  color: var(--beui-primary); font-variant-numeric: tabular-nums;
}
.be-upvote {
  position: relative; isolation: isolate; display: inline-flex; box-sizing: border-box; align-items: center; justify-content: center;
  overflow: hidden; border: 1px solid var(--beui-border); background: transparent; color: var(--beui-foreground);
  font: inherit; font-size: 0.875rem; line-height: 1.25rem; font-weight: 500; font-variant-numeric: tabular-nums; outline: none;
  transition: color 0.2s cubic-bezier(0.4, 0, 0.2, 1), background-color 0.2s cubic-bezier(0.4, 0, 0.2, 1), border-color 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}
.be-upvote.is-vertical { min-width: 3rem; flex-direction: column; gap: 0.125rem; border-radius: 1rem; padding: 0.5rem 0.625rem; }
.be-upvote.is-horizontal { height: 2.25rem; gap: 0.375rem; border-radius: 9999px; padding: 0 0.875rem 0 0.625rem; }
@media (hover: hover) {
  .be-upvote:not(.is-voted):hover { background: color-mix(in oklab, var(--beui-muted) 60%, transparent); }
}
.be-upvote.is-voted { border-color: var(--beui-primary); color: var(--beui-primary-foreground); }
.be-upvote:focus-visible { box-shadow: 0 0 0 2px var(--beui-background), 0 0 0 4px color-mix(in oklab, var(--beui-ring) 50%, transparent); }
.be-upvote:disabled { pointer-events: none; opacity: 0.5; }
.be-upvote-fill { position: absolute; inset: 0; z-index: -1; background: var(--beui-primary); }
.be-upvote-arrow { position: relative; display: inline-flex; width: 18px; height: 18px; overflow: hidden; }
.be-upvote-arrow-face { position: absolute; inset: 0; display: inline-flex; }
.be-upvote-solid { fill: currentColor; }
</style>
