<script lang="ts">
/** English defaults. Override per instance with `labels`. */
export const bookmarkButtonMessages = {
  save: 'Save',
  saved: 'Saved',
  saveName: 'Save {name}',
}
export type BookmarkButtonMessages = typeof bookmarkButtonMessages
</script>

<script setup lang="ts">
/**
 * A save toggle. Saving drops a filled ribbon into the bookmark from above; it lands with a little
 * spring and a check cuts into it while the label morphs to Saved. Unsaving lifts the ribbon back out
 * the top.
 */
import { motion } from 'motion-v'
import { computed } from 'vue'
import { easeIn, easeOut, pressSpring } from '../core/motion'
import { useReducedMotion } from '../core/reduced-motion'
import { dropSound } from '../sounds/drop'
import { tapSound } from '../sounds/tap'
import { useSound } from '../sounds/use-sound'
import { useOpenState } from '../primitives/state'
import { formatLabel } from './labels'
import TextMorph from './TextMorph.vue'

const props = withDefaults(defineProps<{
  /** Play a drop on save and a tap on removal. Default: false. */
  sound?: boolean
  /** Whether the item is saved, for controlled use. */
  saved?: boolean
  /** The initial saved state when uncontrolled. Default: false */
  defaultSaved?: boolean
  /** Show "Save" / "Saved" next to the icon. Icon only when false. */
  showLabel?: boolean
  /** What is being saved, for the accessible name ("Save {name}"). */
  name?: string
  /** Override any built-in string, e.g. for translation. */
  labels?: Partial<BookmarkButtonMessages>
}>(), { saved: undefined, defaultSaved: false, showLabel: true })
const emit = defineEmits<{
  /** Called with the new state when the button is pressed. */
  'update:saved': [saved: boolean]
  /** The native click, before the toggle. Call `preventDefault()` to keep the state. */
  click: [event: MouseEvent]
}>()

const RIBBON = 'M7 3.5h10a1.5 1.5 0 0 1 1.5 1.5v15.5L12 16.5l-6.5 4V5A1.5 1.5 0 0 1 7 3.5z'
const CHECK = 'M9 9.75l2.1 2.1L15 8'
// The ribbon falls into the outline and lands on a light spring, a physical drop rather than a
// fade. It lifts back out on an accelerating curve, the way something pulled up leaves.
const DROP = { type: 'spring', stiffness: 520, damping: 26, mass: 0.7 } as const
const LIFT = { duration: 0.2, ease: easeIn } as const
const DRAW = { duration: 0.22, ease: easeOut, delay: 0.16 } as const
const UNDRAW = { duration: 0.1, ease: easeOut } as const
const INSTANT = { duration: 0 } as const

const t = computed(() => ({ ...bookmarkButtonMessages, ...props.labels }))
const reduce = useReducedMotion()
const soundOptions = { enabled: () => props.sound === true }
const playSave = useSound(dropSound, soundOptions)
const playUnsave = useSound(tapSound, soundOptions)
const { open: saved, setOpen: setSaved } = useOpenState(() => props.saved, props.defaultSaved, next => emit('update:saved', next))
// One steady name, so screen readers announce the state through aria-pressed instead of a label
// that changes under them.
const label = computed(() => props.name ? formatLabel(t.value.saveName, { name: props.name }) : t.value.save)
const ribbon = computed(() => reduce.value ? { opacity: saved.value ? 1 : 0 } : { y: saved.value ? 0 : -24 })
const ribbonTransition = computed(() => reduce.value ? { duration: 0.15 } : saved.value ? DROP : LIFT)
const checkTransition = computed(() => reduce.value ? INSTANT : saved.value ? DRAW : UNDRAW)

function onClick(event: MouseEvent) {
  emit('click', event)
  if (event.defaultPrevented) return
  const next = !saved.value
  if (next) playSave()
  else playUnsave({ pitch: 0.85 })
  setSaved(next)
}
</script>

<template>
  <motion.button
    type="button"
    class="be-bookmark-button"
    :data-saved="saved || undefined"
    :aria-pressed="saved"
    :aria-label="label"
    :while-press="reduce ? undefined : { scale: 0.94 }"
    :transition="pressSpring"
    @click="onClick"
  >
    <!-- The svg clips to its box, so the ribbon is hidden above it until it falls in. -->
    <svg viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="be-bookmark-button-icon">
      <path :d="RIBBON" stroke="currentColor" stroke-width="2" />
      <motion.g :initial="false" :animate="ribbon" :transition="ribbonTransition">
        <path :d="RIBBON" fill="currentColor" stroke="currentColor" stroke-width="2" />
        <motion.path :d="CHECK" class="be-bookmark-button-check" stroke-width="2" :initial="false" :animate="{ pathLength: saved ? 1 : 0 }" :transition="checkTransition" />
      </motion.g>
    </svg>
    <!-- Save → Saved keeps the word and springs a "d" onto the end. -->
    <span v-if="showLabel" aria-hidden="true" class="be-bookmark-button-label"><TextMorph>{{ saved ? t.saved : t.save }}</TextMorph></span>
  </motion.button>
</template>

<style scoped>
.be-bookmark-button { display: inline-flex; box-sizing: border-box; height: 2rem; align-items: center; padding: 0 .5rem; border: 1px solid var(--beui-border); border-radius: 9999px; background: transparent; color: var(--beui-muted-foreground); font: inherit; font-size: .875rem; font-weight: 500; line-height: 1.25rem; cursor: pointer; outline: none; transition: color .2s cubic-bezier(.4, 0, .2, 1), background-color .2s cubic-bezier(.4, 0, .2, 1), border-color .2s cubic-bezier(.4, 0, .2, 1); }
.be-bookmark-button[data-saved] { border-color: color-mix(in oklab, var(--beui-primary) 30%, transparent); background: color-mix(in oklab, var(--beui-primary) 10%, transparent); color: var(--beui-primary); }
@media (hover: hover) { .be-bookmark-button:not([data-saved]):hover { background: color-mix(in oklab, var(--beui-muted) 60%, transparent); color: var(--beui-foreground); } }
.be-bookmark-button:focus-visible { box-shadow: 0 0 0 2px color-mix(in oklab, var(--beui-ring) 50%, transparent); }
.be-bookmark-button:disabled { pointer-events: none; opacity: .5; }
.be-bookmark-button-icon { width: 1rem; height: 1rem; flex-shrink: 0; overflow: hidden; }
.be-bookmark-button-check { stroke: var(--beui-background); }
.be-bookmark-button-label { padding: 0 .375rem; }
</style>
