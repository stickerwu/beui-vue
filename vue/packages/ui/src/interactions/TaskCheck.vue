<script lang="ts">
/** English defaults. Override per instance with `labels`. */
export const taskCheckMessages = {
  /** Accessible name used only when the row has no task text. */
  task: 'Task',
}
export type TaskCheckMessages = typeof taskCheckMessages
</script>

<script setup lang="ts">
/**
 * A to-do row. Checking fills the round box with the primary color, draws the check mark in, then
 * strikes a line through the task text from left to right as the text dims. Unchecking retracts the
 * line right to left and clears the box, faster. Built on a native checkbox labelled by the text:
 * `class` and `style` go to the row, every other attribute (`name`, `value`, `aria-*`, `@click`) to
 * the checkbox.
 */
import { motion } from 'motion-v'
import { computed, nextTick, shallowRef, useAttrs, useTemplateRef } from 'vue'
import { easeOut, pressSpring } from '../core/motion'
import { useReducedMotion } from '../core/reduced-motion'
import { checkSound } from '../sounds/check'
import { tapSound } from '../sounds/tap'
import { useSound } from '../sounds/use-sound'
import { useControlled } from './count-shared'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
  /** Play a check on done and a light tap on undo. Default: false. */
  sound?: boolean
  /** Whether the task is done, for controlled use. */
  checked?: boolean
  /** Whether the task starts done when uncontrolled. Default: false */
  defaultChecked?: boolean
  /** Stop the row taking input and dim it. Default: false */
  disabled?: boolean
  /** Override any built-in string, e.g. for translation. */
  labels?: Partial<TaskCheckMessages>
}>(), { checked: undefined, defaultChecked: false, disabled: false })
const emit = defineEmits<{
  /** Called with the next state when the task is checked or unchecked. */
  'update:checked': [checked: boolean]
}>()
defineSlots<{
  /** The task text. It is the checkbox's label and is truncated to one line. */
  default?(): unknown
}>()

const CHECK_PATH = 'M6 12.5l4 4L18 8'
const INSTANT = { duration: 0 } as const
// The strike is a pen stroke: it draws in wavy, then morphs straight. Both paths share their
// commands, so `d` morphs point for point. Drawn in a 100 by 6 box stretched over the text.
const STRIKE_WAVY = 'M0 3C8 0.6 17 5.4 25 3S42 0.6 50 3S67 5.4 75 3S92 0.6 100 3'
const STRIKE_FLAT = 'M0 3C8 3 17 3 25 3S42 3 50 3S67 3 75 3S92 3 100 3'
// Checking runs as one beat: the fill pops in from the center, the mark springs in as it draws, a
// ring ripples out, then the pen strikes across the text. Unchecking mirrors it faster: the strike
// retracts first, then the mark and fill shrink away. The fill and mark land with a visible bounce,
// well under critical damping; specific to this celebratory check.
const FILL_SPRING = { type: 'spring', stiffness: 520, damping: 14, mass: 0.6 } as const
const MARK_SPRING = { type: 'spring', stiffness: 600, damping: 13, mass: 0.5, delay: 0.06 } as const
const FILL_OUT = { duration: 0.14, ease: easeOut, delay: 0.08 } as const
const MARK_IN = { duration: 0.22, ease: easeOut, delay: 0.06 } as const
const MARK_OUT = { duration: 0.12, ease: easeOut, delay: 0.04 } as const
const RIPPLE = { duration: 0.45, ease: easeOut } as const
const STRIKE_IN = { duration: 0.3, ease: easeOut, delay: 0.16 } as const
const STRIKE_OUT = { duration: 0.16, ease: easeOut } as const
// Once drawn, the wavy stroke settles straight on a soft, springy morph.
const STRAIGHTEN = { type: 'spring', stiffness: 260, damping: 11, mass: 0.6, delay: 0.42 } as const
// The text gives a small nudge as the strike passes through it.
const NUDGE = { duration: 0.36, ease: easeOut, times: [0, 0.4, 1], delay: 0.2 }
// The text dims as the strike lands, and brightens at once on undo.
const DIM_DELAY_MS = 160
const PRESS_VARIANTS = { rest: { scale: 1 }, press: { scale: 0.9 } }

const attrs = useAttrs()
const t = computed(() => ({ ...taskCheckMessages, ...props.labels }))
const reduce = useReducedMotion()
const soundOptions = { enabled: () => props.sound === true }
const playCheck = useSound(checkSound, soundOptions)
const playUncheck = useSound(tapSound, soundOptions)
const { value: checked, set } = useControlled(() => props.checked, props.defaultChecked)
const input = useTemplateRef<HTMLInputElement>('input')
// Counts checks, so each one remounts the ripple and plays it again.
const ripples = shallowRef(0)

function rowAttrs() {
  // Vue's StyleValue is wider than the motion element's style prop.
  return { class: attrs.class, style: attrs.style as never }
}
function inputAttrs() {
  const { class: _class, style: _style, ...rest } = attrs
  return rest
}

function onChange(event: Event) {
  const next = (event.target as HTMLInputElement).checked
  if (next) {
    playCheck()
    ripples.value += 1
  } else playUncheck()
  set(next)
  emit('update:checked', next)
  // A parent that keeps its value must not be left with a box that flipped on its own.
  void nextTick(() => {
    if (input.value && input.value.checked !== checked.value) input.value.checked = checked.value
  })
}

const animateOn = computed(() => !reduce.value)
const fill = computed(() => reduce.value
  ? { opacity: checked.value ? 1 : 0, scale: 1 }
  : { opacity: checked.value ? 1 : 0, scale: checked.value ? 1 : 0 })
const fillTransition = computed(() => reduce.value
  ? { duration: 0.2, ease: easeOut }
  : checked.value ? { scale: FILL_SPRING, opacity: { duration: 0.08 } } : { scale: FILL_OUT, opacity: FILL_OUT })
const mark = computed(() => ({ scale: reduce.value || checked.value ? 1 : 0.4 }))
const markTransition = computed(() => checked.value && !reduce.value ? MARK_SPRING : MARK_OUT)
const path = computed(() => reduce.value
  ? { pathLength: 1, opacity: checked.value ? 1 : 0 }
  : { pathLength: checked.value ? 1 : 0, opacity: checked.value ? 1 : 0 })
const pathTransition = computed(() => checked.value ? MARK_IN : MARK_OUT)
const nudge = computed(() => ({ x: checked.value && !reduce.value ? [0, 2, 0] : 0 }))
const nudgeTransition = computed(() => checked.value && !reduce.value ? NUDGE : INSTANT)
const strike = computed(() => ({
  clipPath: reduce.value || checked.value ? 'inset(-2px 0% -2px -2px)' : 'inset(-2px 100% -2px -2px)',
  opacity: checked.value ? 1 : 0,
}))
const strikeTransition = computed(() => reduce.value
  ? { duration: 0.2, ease: easeOut }
  : checked.value
    ? { clipPath: STRIKE_IN, opacity: { ...STRIKE_IN, duration: 0.05 } }
    : { clipPath: STRIKE_OUT, opacity: { ...STRIKE_OUT, delay: 0.12, duration: 0.04 } })
const strikePath = computed(() => ({ d: reduce.value || checked.value ? STRIKE_FLAT : STRIKE_WAVY }))
// Back to wavy only once it has fully retracted.
const strikePathTransition = computed(() => reduce.value ? INSTANT : checked.value ? STRAIGHTEN : { duration: 0, delay: 0.2 })
const textDelay = computed(() => checked.value && !reduce.value ? `${DIM_DELAY_MS}ms` : '0ms')
</script>

<template>
  <motion.label
    class="be-task-check"
    v-bind="rowAttrs()"
    initial="rest"
    animate="rest"
    :data-disabled="disabled || undefined"
    :while-press="reduce || disabled ? undefined : 'press'"
  >
    <input
      ref="input"
      type="checkbox"
      class="be-task-check-input"
      :checked="checked"
      :disabled="disabled"
      :aria-label="$slots.default ? undefined : t.task"
      v-bind="inputAttrs()"
      @change="onChange"
    >
    <!-- Press feedback, driven by the label so a tap on the text presses the box too. -->
    <motion.span aria-hidden="true" class="be-task-check-box" :variants="PRESS_VARIANTS" :transition="pressSpring">
      <span class="be-task-check-circle" :data-checked="checked || undefined">
        <!-- A ring ripples out from the circle on each check. -->
        <motion.span
          v-if="ripples > 0 && animateOn"
          :key="ripples"
          aria-hidden="true"
          class="be-task-check-ripple"
          :initial="{ scale: 1, opacity: 0.5 }"
          :animate="{ scale: 2, opacity: 0 }"
          :transition="RIPPLE"
        />
        <!-- The fill pops in from the center with a bounce, a touch past the ring, and shrinks away on undo. -->
        <motion.span class="be-task-check-fill" :initial="false" :animate="fill" :transition="fillTransition" />
        <motion.svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="3"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
          class="be-task-check-mark"
          :initial="false"
          :animate="mark"
          :transition="markTransition"
        >
          <motion.path :d="CHECK_PATH" :initial="false" :animate="path" :transition="pathTransition" />
        </motion.svg>
      </span>
    </motion.span>
    <motion.span
      class="be-task-check-text"
      :data-checked="checked || undefined"
      :initial="false"
      :animate="nudge"
      :transition="nudgeTransition"
      :style="{ transitionDelay: textDelay }"
    >
      <slot />
      <!-- The strike, a pen stroke rather than text-decoration. It is drawn by a clip wiping left to
           right rather than pathLength: the stroke is non-scaling, so dash lengths count in screen
           pixels and a pathLength draw would stop short of the end. -->
      <motion.svg
        aria-hidden="true"
        viewBox="0 0 100 6"
        preserveAspectRatio="none"
        class="be-task-check-strike"
        :initial="false"
        :animate="strike"
        :transition="strikeTransition"
      >
        <motion.path
          fill="none"
          stroke="currentColor"
          stroke-width="1.25"
          stroke-linecap="round"
          vector-effect="non-scaling-stroke"
          :initial="false"
          :animate="strikePath"
          :transition="strikePathTransition"
        />
      </motion.svg>
    </motion.span>
  </motion.label>
</template>

<style scoped>
.be-task-check { position: relative; display: inline-flex; box-sizing: border-box; max-width: 100%; min-width: 0; align-items: center; gap: .75rem; font-size: .875rem; line-height: 1.25rem; cursor: pointer; user-select: none; -webkit-user-select: none; }
.be-task-check[data-disabled] { cursor: not-allowed; opacity: .6; }
.be-task-check-input { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
.be-task-check-box { position: relative; display: inline-flex; width: 1.25rem; height: 1.25rem; flex-shrink: 0; border-radius: 9999px; }
.be-task-check-input:focus-visible + .be-task-check-box { box-shadow: 0 0 0 2px var(--beui-background), 0 0 0 4px color-mix(in oklab, var(--beui-ring) 50%, transparent); }
.be-task-check-circle { position: relative; display: inline-flex; box-sizing: border-box; width: 1.25rem; height: 1.25rem; align-items: center; justify-content: center; border: 2px solid color-mix(in oklab, var(--beui-muted-foreground) 50%, transparent); border-radius: 9999px; transition: border-color .2s cubic-bezier(.4, 0, .2, 1); }
.be-task-check-circle[data-checked] { border-color: var(--beui-primary); }
.be-task-check-ripple { position: absolute; inset: -2px; box-sizing: border-box; border: 2px solid var(--beui-primary); border-radius: 9999px; pointer-events: none; }
.be-task-check-fill { position: absolute; inset: -2px; border-radius: 9999px; background: var(--beui-primary); }
.be-task-check-mark { position: relative; width: .875rem; height: .875rem; color: var(--beui-primary-foreground, #fff); }
.be-task-check-text { position: relative; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--beui-foreground); transition: color .2s cubic-bezier(.4, 0, .2, 1); }
.be-task-check-text[data-checked] { color: var(--beui-muted-foreground); }
.be-task-check-strike { position: absolute; top: calc(50% + .5px); left: 0; width: 100%; height: .375rem; overflow: visible; transform: translateY(-50%); pointer-events: none; }
</style>
