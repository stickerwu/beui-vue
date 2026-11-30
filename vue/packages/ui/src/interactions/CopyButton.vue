<script lang="ts">
/** English defaults. Override per instance with `labels`. */
export const copyButtonMessages = {
  copy: 'Copy',
  copied: 'Copied',
}
export type CopyButtonMessages = typeof copyButtonMessages
</script>

<script setup lang="ts">
/**
 * Copies text and confirms it: the button tints, the copy icon blurs away as a check scales in and
 * draws its stroke, and with a label the word morphs to Copied while the pill resizes. It settles
 * back after `timeout`.
 */
import { AnimatePresence, motion } from 'motion-v'
import { computed, onBeforeUnmount, shallowRef } from 'vue'
import { easeOut, pressSpring, swapSpring } from '../core/motion'
import { useReducedMotion } from '../core/reduced-motion'
import { copySound } from '../sounds/copy'
import { useSound } from '../sounds/use-sound'
import TextMorph from './TextMorph.vue'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
  /** Play a confirmation after the clipboard accepts the text. Default: false. */
  sound?: boolean
  /** Text to copy, or a function that returns it at click time. */
  value: string | (() => string)
  /** How long the copied state holds, in milliseconds. */
  timeout?: number
  /** Show "Copy" / "Copied" next to the icon. */
  showLabel?: boolean
  /** Override any built-in string, e.g. for translation. */
  labels?: Partial<CopyButtonMessages>
}>(), { timeout: 1600, showLabel: false })
const emit = defineEmits<{
  /** Called with the copied text after it reaches the clipboard. */
  copy: [value: string]
  /** The native click, before the copy. Call `preventDefault()` to skip the copy. */
  click: [event: MouseEvent]
}>()

const EXIT = { duration: 0.12, ease: easeOut } as const
// Faces fade in fast so the swap never shows an empty slot.
const FADE_IN = { duration: 0.12, ease: easeOut } as const
// The check's stroke draws a beat after it starts to appear.
const DRAW = { duration: 0.28, ease: easeOut, delay: 0.06 } as const

const t = computed(() => ({ ...copyButtonMessages, ...props.labels }))
const reduce = useReducedMotion()
const soundOptions = { enabled: () => props.sound === true }
const playCopy = useSound(copySound, soundOptions)
const copied = shallowRef(false)
let timer: ReturnType<typeof setTimeout> | undefined
let alive = true
onBeforeUnmount(() => {
  alive = false
  clearTimeout(timer)
})

// In from a little smaller and blurred, out the same way, so the change reads as one gesture in
// both directions.
const hidden = computed(() => ({ opacity: 0, scale: reduce.value ? 1 : 0.5, filter: reduce.value ? 'blur(0px)' : 'blur(4px)' }))
const shown = { opacity: 1, scale: 1, filter: 'blur(0px)' }
const exit = computed(() => ({ ...hidden.value, transition: EXIT }))

async function onClick(event: MouseEvent) {
  emit('click', event)
  if (event.defaultPrevented) return
  const text = typeof props.value === 'function' ? props.value() : props.value
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    return
  }
  if (!alive) return
  playCopy()
  copied.value = true
  emit('copy', text)
  clearTimeout(timer)
  timer = setTimeout(() => { copied.value = false }, props.timeout)
}
</script>

<template>
  <motion.button
    type="button"
    class="be-copy-button"
    :data-copied="copied || undefined"
    :aria-label="showLabel ? undefined : t.copy"
    :while-press="reduce ? undefined : { scale: 0.95 }"
    :transition="pressSpring"
    v-bind="$attrs"
    @click="onClick"
  >
    <span aria-hidden="true" class="be-copy-button-icon">
      <AnimatePresence :initial="false">
        <motion.span
          :key="copied ? 'check' : 'copy'"
          class="be-copy-button-face"
          :initial="hidden"
          :animate="shown"
          :exit="exit"
          :transition="{ ...swapSpring, opacity: FADE_IN }"
        >
          <svg v-if="copied" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <motion.path d="M4.5 12.5l5 5L19.5 7" :initial="{ pathLength: reduce ? 1 : 0 }" :animate="{ pathLength: 1 }" :transition="reduce ? { duration: 0 } : DRAW" />
          </svg>
          <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
            <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
          </svg>
        </motion.span>
      </AnimatePresence>
    </span>
    <!-- Copy → Copied keeps "Cop" and springs the rest in letter by letter. -->
    <span v-if="showLabel" class="be-copy-button-label"><TextMorph>{{ copied ? t.copied : t.copy }}</TextMorph></span>
  </motion.button>
  <!-- Outside the button, so the announcement never joins its name. -->
  <span aria-live="polite" class="be-copy-button-sr">{{ copied ? t.copied : '' }}</span>
</template>

<style scoped>
.be-copy-button { display: inline-flex; box-sizing: border-box; height: 2rem; align-items: center; padding: 0 .5rem; border: 1px solid var(--beui-border); border-radius: 9999px; background: transparent; color: var(--beui-muted-foreground); font: inherit; font-size: .875rem; font-weight: 500; line-height: 1.25rem; cursor: pointer; outline: none; transition: color .2s cubic-bezier(.4, 0, .2, 1), background-color .2s cubic-bezier(.4, 0, .2, 1), border-color .2s cubic-bezier(.4, 0, .2, 1); }
.be-copy-button[data-copied] { border-color: color-mix(in oklab, var(--beui-primary) 30%, transparent); background: color-mix(in oklab, var(--beui-primary) 10%, transparent); color: var(--beui-primary); }
@media (hover: hover) { .be-copy-button:not([data-copied]):hover { background: color-mix(in oklab, var(--beui-muted) 60%, transparent); color: var(--beui-foreground); } }
.be-copy-button:focus-visible { box-shadow: 0 0 0 2px color-mix(in oklab, var(--beui-ring) 50%, transparent); }
.be-copy-button:disabled { pointer-events: none; opacity: .5; }
.be-copy-button-icon { position: relative; display: inline-flex; width: 1rem; height: 1rem; flex-shrink: 0; align-items: center; justify-content: center; }
.be-copy-button-face { position: absolute; inset: 0; display: inline-flex; align-items: center; justify-content: center; }
.be-copy-button-face svg { width: 1rem; height: 1rem; }
.be-copy-button-label { padding: 0 .375rem; }
.be-copy-button-sr { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
</style>
