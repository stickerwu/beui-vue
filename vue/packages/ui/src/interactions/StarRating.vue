<script lang="ts">
export const starRatingMessages = {
  rating: 'Rating',
  star: '{value} of {max} stars',
}
export type StarRatingMessages = typeof starRatingMessages
</script>

<script setup lang="ts">
import { animate, motion } from 'motion-v'
import { computed, onBeforeUnmount, shallowRef, watch } from 'vue'
import { formatMessage } from '../blocks/messages'
import { easeOut, pressSpring } from '../core/motion'
import { useMountedMedia } from '../core/mounted-media'
import { useReducedMotion } from '../core/reduced-motion'
import { selectSound } from '../sounds/select'
import { useSound } from '../sounds/use-sound'
import CountIcon from './CountIcon.vue'
import { useControlled } from './count-shared'

/**
 * A star rating built as a radio group. A new rating sends a wave down the row: each newly lit star
 * hops and fills in turn, and the chosen star lands last with a pop and a burst of sparks. Lowering
 * it drains the stars right to left. Hovering lifts the star under the pointer and previews the fill.
 */
const props = withDefaults(defineProps<{
  /** Play a selection tick that rises in pitch with the rating. Default: false. */
  sound?: boolean
  /** Selected stars, 0 for none. */
  modelValue?: number
  /** The initial rating when uncontrolled. Default: 0 */
  defaultValue?: number
  /** Number of stars. Default: 5 */
  max?: number
  /** Shows the value without taking input. Default: false */
  readOnly?: boolean
  /** Dims the stars and stops input. Default: false */
  disabled?: boolean
  /** Star size in pixels. Default: 20 */
  size?: number
  /** Override any built-in string, e.g. for translation. */
  labels?: Partial<StarRatingMessages>
}>(), { modelValue: undefined, defaultValue: 0, max: 5, readOnly: false, disabled: false, size: 20 })
const emit = defineEmits<{
  /** Called with the new rating when a star is picked. */
  'update:modelValue': [value: number]
}>()

const t = computed(() => ({ ...starRatingMessages, ...props.labels }))
const reduce = useReducedMotion()
const soundOptions = { enabled: () => props.sound === true }
const playSelect = useSound(selectSound, soundOptions)
const canHover = useMountedMedia('(hover: hover) and (pointer: fine)')
const { value, set } = useControlled(() => props.modelValue, props.defaultValue)
const hover = shallowRef<number | null>(null)
const interactive = computed(() => !props.readOnly && !props.disabled)

// One beat per star, so a new rating travels along the row as a wave.
const STAGGER = 0.06
const FILL = { duration: 0.28, ease: easeOut } as const
const DRAIN = { duration: 0.18, ease: easeOut } as const
const PREVIEW = { duration: 0.12, ease: easeOut } as const
const HOP = { duration: 0.42, ease: easeOut } as const
// Six sparks around the chosen star, alternating near and far.
const SPARKS = Array.from({ length: 6 }, (_, index) => {
  const angle = (index / 6) * Math.PI * 2 - Math.PI / 2
  const distance = index % 2 === 0 ? 1 : 0.72
  return { id: index, x: Math.cos(angle) * distance, y: Math.sin(angle) * distance, far: index % 2 === 0 }
})

type Sweep = { from: number, to: number }
// The last change, so fills wave left to right and drains right to left. A hover clears it:
// previews change at once.
const sweep = shallowRef<Sweep | null>(null)
// Each change to play out: the wave, the pop and the sparks. Its id replays them even when the same
// star is chosen again.
const play = shallowRef<(Sweep & { id: number }) | null>(null)
const buttons: (HTMLButtonElement | null)[] = []

const previewing = computed(() => interactive.value && canHover.value && hover.value !== null)
const shown = computed(() => (previewing.value ? (hover.value as number) : value.value))
const burst = computed(() => (play.value && play.value.to > 0 ? { star: play.value.to, id: play.value.id } : null))
// Roving tab stop: the checked star, or the first one when nothing is rated.
const tabStop = computed(() => Math.max(1, Math.min(value.value, props.max)))

// Any change of value plays, whether it came from a click, a key, or a parent setting `modelValue`.
// The watcher runs before the render, so the wave starts together with the new value.
watch(value, (next, seen) => {
  // Wave from what was lit: the hover preview when there was one.
  const from = previewing.value ? Math.min(seen, shown.value) : seen
  sweep.value = { from, to: next }
  play.value = { from, to: next, id: (play.value?.id ?? 0) + 1 }
})

// The hops and the pop are played on the star faces directly.
const running: { stop: () => void }[] = []
function stopAll() {
  for (const controls of running.splice(0)) controls.stop()
}
watch(() => play.value?.id, () => {
  const current = play.value
  if (!current || reduce.value || current.to === 0) return
  const face = (star: number) => buttons[star - 1]?.querySelector('[data-star-face]') ?? null
  const { from, to } = current
  // A new batch leaves the last one to finish its hops; only the latest is stopped on unmount.
  running.length = 0
  const start = to > from ? from + 1 : to
  for (let star = start; star < to; star++) {
    const element = face(star)
    if (element) running.push(animate(element, { y: [0, -6, 0], rotate: [0, -12, 0] }, { ...HOP, delay: (star - start) * STAGGER }))
  }
  const chosen = face(to)
  const delay = Math.max(0, to - start) * STAGGER
  if (chosen) running.push(animate(chosen, { scale: [0.6, 1], rotate: [-20, 0] }, { ...pressSpring, delay }))
}, { flush: 'post' })
onBeforeUnmount(stopAll)

/** Where a star sits in the current wave, in seconds. */
function waveDelay(star: number) {
  if (reduce.value || !sweep.value) return 0
  const { from, to } = sweep.value
  if (to > from && star > from && star <= to) return (star - from - 1) * STAGGER
  if (to < from && star > to && star <= from) return (from - star) * STAGGER
  return 0
}

function select(next: number) {
  if (!interactive.value) return
  const clamped = Math.max(1, Math.min(props.max, next))
  playSelect({ pitch: 2 ** ((clamped - 1) / 12) })
  // Choosing the star that is already set replays its pop; any other choice plays through the
  // value change above.
  if (clamped === value.value) {
    play.value = { from: value.value, to: value.value, id: (play.value?.id ?? 0) + 1 }
    return
  }
  set(clamped)
  emit('update:modelValue', clamped)
}

function onKeyDown(event: KeyboardEvent, star: number) {
  const moves: Record<string, number> = {
    ArrowRight: star + 1, ArrowUp: star + 1, ArrowLeft: star - 1, ArrowDown: star - 1, Home: 1, End: props.max,
  }
  const target = moves[event.key]
  if (target === undefined) return
  event.preventDefault()
  const next = Math.max(1, Math.min(props.max, target))
  buttons[next - 1]?.focus()
  select(next)
}

function enter(star: number) {
  if (!interactive.value) return
  hover.value = star
  sweep.value = null
}

function fillTransition(star: number) {
  if (reduce.value) return { duration: 0 }
  const base = previewing.value ? PREVIEW : star <= shown.value ? FILL : DRAIN
  return { ...base, delay: previewing.value ? 0 : waveDelay(star) }
}
</script>

<template>
  <div
    role="radiogroup" :aria-label="t.rating" :aria-readonly="readOnly || undefined" :aria-disabled="disabled || undefined"
    class="be-stars" :class="{ 'is-disabled': disabled }" @pointerleave="hover = null"
  >
    <button
      v-for="star in max" :key="star" :ref="(node) => { buttons[star - 1] = node as HTMLButtonElement | null }" type="button" role="radio"
      :aria-checked="star === value" :aria-label="formatMessage(t.star, { value: star, max })" :tabindex="star === tabStop ? 0 : -1"
      :disabled="disabled" class="be-star" :class="{ 'is-interactive': interactive, 'is-readonly': readOnly }"
      @click="select(star)" @keydown="onKeyDown($event, star)" @pointerenter="enter(star)"
    >
      <span v-if="burst?.star === star && !reduce" :key="burst.id" aria-hidden="true" class="be-star-sparks">
        <motion.span
          v-for="spark in SPARKS" :key="spark.id" class="be-star-spark" :class="spark.far ? 'is-far' : 'is-near'"
          :style="{ translate: '-50% -50%' }" :initial="{ opacity: 0, x: 0, y: 0 }"
          :animate="{ opacity: [0, 1, 0], x: spark.x * size, y: spark.y * size }"
          :transition="{ duration: 0.45, ease: easeOut, delay: waveDelay(star) + 0.05 }"
        />
      </span>
      <!-- Lift on hover lives on its own layer, so it never fights the hop and pop played on the face inside. -->
      <motion.span
        aria-hidden="true" class="be-star-lift" :initial="false"
        :animate="{ y: previewing && star === hover && !reduce ? -3 : 0 }" :transition="pressSpring"
      >
        <span data-star-face class="be-star-face">
          <CountIcon name="Star" :size="size" class="be-star-base" />
          <!-- The fill blooms from the star's centre, and drains back to it. -->
          <motion.span
            class="be-star-fill" :initial="false"
            :animate="{ clipPath: star <= shown ? 'circle(75% at 50% 55%)' : 'circle(0% at 50% 55%)' }" :transition="fillTransition(star)"
          >
            <CountIcon name="Star" :size="size" class="be-star-solid" :class="{ 'is-preview': previewing && shown !== value }" />
          </motion.span>
        </span>
      </motion.span>
    </button>
  </div>
</template>

<style scoped>
.be-stars { display: inline-flex; align-items: center; }
.be-stars.is-disabled { opacity: 0.5; }
.be-star {
  position: relative; display: inline-flex; box-sizing: border-box; align-items: center; justify-content: center;
  border: 0; border-radius: 9999px; padding: 0.125rem; background: transparent; color: inherit; font: inherit;
  cursor: default; outline: none;
}
.be-star.is-interactive { cursor: pointer; }
.be-star.is-readonly { pointer-events: none; }
.be-star:focus-visible { box-shadow: 0 0 0 2px color-mix(in oklab, var(--beui-ring) 50%, transparent); }
.be-star-sparks { pointer-events: none; position: absolute; inset: 0; }
.be-star-spark { position: absolute; top: 50%; left: 50%; border-radius: 9999px; background: oklch(82.8% 0.189 84.429); }
.be-star-spark.is-far { width: 0.25rem; height: 0.25rem; }
.be-star-spark.is-near { width: 3px; height: 3px; }
.be-star-lift { display: inline-flex; }
.be-star-face { position: relative; display: inline-flex; }
.be-star-base { fill: var(--beui-muted); color: color-mix(in oklab, var(--beui-muted-foreground) 30%, transparent); }
.be-star-fill { position: absolute; inset: 0; display: inline-flex; }
.be-star-solid { fill: currentColor; color: oklch(82.8% 0.189 84.429); transition: color 0.15s cubic-bezier(0.4, 0, 0.2, 1); }
.be-star-solid.is-preview { color: oklch(87.9% 0.169 91.605); }
</style>
