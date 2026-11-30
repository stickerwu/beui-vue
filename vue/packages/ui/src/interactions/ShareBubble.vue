<script setup lang="ts">
/**
 * One action bubble of the share fan. It sits on the arc at its index, lifts and shows its name when
 * it is the one you are on, and turns into a check once its action is done. While it flies home it
 * stops taking input at once (`PresenceGate`). Press, pointer, focus and key listeners fall through
 * to the button, so `ShareButton` owns what they do.
 */
import { AnimatePresence, motion } from 'motion-v'
import { computed } from 'vue'
import { easeOut, pressSpring } from '../core/motion'
import { useReducedMotion } from '../core/reduced-motion'
import PresenceGate from '../layout/PresenceGate.vue'
import type { ShareAction } from './share-parts'

const props = defineProps<{
  /** The action this bubble stands for. */
  action: ShareAction
  /** Its place in the fan, from the left. */
  index: number
  /** How many actions the fan has. */
  count: number
  /** Whether it is the one you are on, so it lifts and shows its name. */
  lifted: boolean
  /** Whether its action is done, so it shows the check and the done label. */
  finished: boolean
  /** Whether any bubble is being lifted, which makes every move spring tighter and without stagger. */
  anyActive: boolean
}>()

// The fan: actions sit on an arc above the button, from upper left to upper right.
const RADIUS = 62
const ARC_FROM = 158
const ARC_TO = 22
// Each action leaves a beat after the one before; they come home faster.
const STAGGER_OUT = 0.04
const STAGGER_IN = 0.025
// Looser than the swap spring on purpose, so each bubble lands with a small settle.
const SPRING_FAN = { type: 'spring', stiffness: 480, damping: 24, mass: 0.6 } as const
const SPRING_HOVER = { type: 'spring', stiffness: 600, damping: 26, mass: 0.5 } as const
const HOME = { duration: 0.18, ease: easeOut } as const

// A name sits on the outer side of its bubble, away from the fan, so it never lands on a neighbour:
// left of the left bubbles, right of the right ones, above the one at the top.
const LABEL_SIDE = {
  left: { from: { x: 4, y: 0 }, style: { translate: '0 -50%' } },
  right: { from: { x: -4, y: 0 }, style: { translate: '0 -50%' } },
  top: { from: { x: 0, y: 4 }, style: { translate: '-50% 0' } },
} as const

const reduce = useReducedMotion()

// Where this action sits on the arc, from the button's centre.
const spot = computed(() => {
  const angle = props.count === 1 ? 90 : ARC_FROM - ((ARC_FROM - ARC_TO) * props.index) / (props.count - 1)
  const radians = (angle * Math.PI) / 180
  return { x: Math.cos(radians) * RADIUS, y: -Math.sin(radians) * RADIUS }
})
const side = computed(() => {
  const name = spot.value.x < -RADIUS / 3 ? 'left' : spot.value.x > RADIUS / 3 ? 'right' : 'top'
  return { name, ...LABEL_SIDE[name] }
})
const text = computed(() => (props.finished && props.action.doneLabel ? props.action.doneLabel : props.action.label))

const bubbleMotion = computed(() => {
  const { x, y } = spot.value
  const lift = props.lifted && !reduce.value
  const wait = props.anyActive || reduce.value ? 0 : props.index * STAGGER_OUT
  return {
    initial: { x: 0, y: 0, scale: reduce.value ? 1 : 0.3, opacity: 0 },
    // The one you are on lifts a little and grows.
    animate: { x, y: lift ? y - 3 : y, scale: lift ? 1.1 : 1, opacity: 1 },
    exit: {
      x: reduce.value ? x : 0,
      y: reduce.value ? y : 0,
      scale: reduce.value ? 1 : 0.3,
      opacity: 0,
      transition: { ...HOME, delay: reduce.value ? 0 : (props.count - 1 - props.index) * STAGGER_IN },
    },
    transition: {
      ...(props.anyActive ? SPRING_HOVER : SPRING_FAN),
      delay: wait,
      opacity: { duration: 0.12, ease: easeOut, delay: reduce.value ? 0 : props.index * STAGGER_OUT },
    },
  }
})
const iconMotion = computed(() => ({
  initial: { opacity: 0, scale: reduce.value ? 1 : 0.5, rotate: reduce.value ? 0 : -30 },
  animate: { opacity: 1, scale: 1, rotate: 0 },
  exit: { opacity: 0, scale: reduce.value ? 1 : 0.5, transition: HOME },
  transition: pressSpring,
}))
const nameMotion = computed(() => {
  const from = reduce.value ? {} : side.value.from
  return {
    initial: { opacity: 0, ...from },
    animate: { opacity: 1, x: 0, y: 0 },
    exit: { opacity: 0, ...from, transition: HOME },
    transition: SPRING_HOVER,
  }
})
</script>

<template>
  <PresenceGate v-slot="{ gate }">
    <motion.button
      v-bind="{ ...gate, ...bubbleMotion }"
      type="button"
      data-share-action
      class="be-bubble"
      :class="[lifted ? 'be-bubble-lifted' : '', finished ? 'be-bubble-done' : '']"
      :aria-label="text"
    >
      <AnimatePresence :initial="false" mode="popLayout">
        <motion.span :key="finished ? 'done' : 'icon'" aria-hidden="true" class="be-bubble-icon" v-bind="iconMotion">
          <svg v-if="finished" class="be-bubble-check" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5" /></svg>
          <component :is="action.icon" v-else />
        </motion.span>
      </AnimatePresence>
      <!-- The name, on the outer side of the bubble you are on. -->
      <AnimatePresence>
        <motion.span
          v-if="lifted"
          :key="finished ? 'done' : 'name'"
          aria-hidden="true"
          class="be-bubble-name"
          :class="`be-bubble-name-${side.name}`"
          :style="side.style"
          v-bind="nameMotion"
        >{{ text }}</motion.span>
      </AnimatePresence>
    </motion.button>
  </PresenceGate>
</template>

<style scoped>
.be-bubble { position: absolute; top: 50%; left: 50%; z-index: 10; box-sizing: border-box; display: inline-flex; width: 2.5rem; height: 2.5rem; margin: -1.25rem 0 0 -1.25rem; align-items: center; justify-content: center; padding: 0; border: 1px solid var(--beui-border); border-radius: 9999px; background: var(--beui-background); color: var(--beui-foreground); font: inherit; outline: none; cursor: pointer; transition: color .2s cubic-bezier(.4, 0, .2, 1), background-color .2s cubic-bezier(.4, 0, .2, 1), border-color .2s cubic-bezier(.4, 0, .2, 1); }
/* The bubble you are on, and its name, sit above its neighbours. */
.be-bubble-lifted { z-index: 30; }
.be-bubble:focus-visible { box-shadow: 0 0 0 2px color-mix(in oklab, var(--beui-ring) 50%, transparent); }
.be-bubble-done { border-color: color-mix(in oklab, var(--beui-primary) 30%, transparent); background: var(--beui-primary); color: var(--beui-primary-foreground); }
.be-bubble-icon { display: inline-flex; }
.be-bubble-check { width: 1rem; height: 1rem; fill: none; stroke: currentColor; stroke-width: 2.5; stroke-linecap: round; stroke-linejoin: round; }
.be-bubble-name { position: absolute; box-sizing: border-box; padding: .125rem .5rem; border: 1px solid var(--beui-border); border-radius: 9999px; background: var(--beui-background); color: var(--beui-foreground); font-size: 11px; line-height: 1.5; font-weight: 500; white-space: nowrap; pointer-events: none; }
.be-bubble-name-left { top: 50%; right: 100%; margin-right: .5rem; }
.be-bubble-name-right { top: 50%; left: 100%; margin-left: .5rem; }
.be-bubble-name-top { bottom: 100%; left: 50%; margin-bottom: .5rem; }
@media (hover: hover) {
  .be-bubble:not(.be-bubble-done):hover { background: var(--beui-muted); }
}
</style>
