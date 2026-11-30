<script setup lang="ts">
import { animate, motion } from 'motion-v'
import { useReducedMotion } from '../core/reduced-motion'
import { computed, inject, onBeforeUnmount, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { useOpenState } from '../primitives/state'
import { easeOut, swapSpring } from '../core/motion'
import { bubbleKey, messageBubbleMessages } from './MessageBubble.vue'

const props = withDefaults(defineProps<{
  /** Whether the full text shows, for controlled use. */
  open?: boolean
  /** Whether the full text shows at first when uncontrolled. Default: false */
  defaultOpen?: boolean
  /** Lines shown while collapsed. Default: 4 */
  collapsedLines?: 2 | 3 | 4 | 5 | 6
  /** Replaces the default "Show more" text. */
  moreLabel?: string
  /** Replaces the default "Show less" text. */
  lessLabel?: string
  /** Classes merged onto the clamped text wrapper. */
  contentClassName?: string
  /** Classes merged onto the show more button. */
  triggerClassName?: string
  className?: string
  /** Override any built-in string. */
  labels?: Partial<typeof messageBubbleMessages>
}>(), { open: undefined, defaultOpen: false, collapsedLines: 4 })

const emit = defineEmits<{
  'update:open': [value: boolean]
  /** Called with the new state when the text expands or collapses. */
  openChange: [value: boolean]
}>()

// Expanded text wipes in top to bottom, quick enough to read straight on.
const REVEAL = { duration: 0.32, ease: easeOut } as const
// Clamped text stays solid to here (%), then fades out by the bottom.
const CLAMP_SOLID = 68
// How soft the moving edge of the wipe is, in % of the text's height.
const WIPE_EDGE = 12

const reduce = useReducedMotion()
const contentId = useId()
const context = inject(bubbleKey, undefined)
const labels = computed(() => ({ ...messageBubbleMessages, ...context?.labels.value, ...props.labels }))
const { open: current, setOpen: set } = useOpenState(() => props.open, props.defaultOpen, next => {
  emit('update:open', next)
  emit('openChange', next)
})

const contentEl = useTemplateRef<HTMLElement>('content')
// Where the clamped text ended: the reveal starts there, so the lines already on screen never blink.
let clampedHeight = 0
// The fade mask, from solid (`solid`%) to clear (`clear`%). Clamped, it softens the last lines; open,
// it wipes down until the text is all solid.
const solid = shallowRef(current.value ? 100 : CLAMP_SOLID)
const clear = shallowRef(current.value ? 100 + WIPE_EDGE : 100)
const mask = computed(() => `linear-gradient(to bottom, #000 ${solid.value}%, transparent ${clear.value}%)`)
let wipe: ReturnType<typeof animate> | undefined

function toggle() {
  if (!current.value) clampedHeight = contentEl.value?.offsetHeight ?? 0
  set(!current.value)
}

// Opening shows the whole text at once (no height animation) and wipes the new lines in from the
// top; closing clamps straight back. Runs after the DOM update and before paint.
watch(current, open => {
  wipe?.stop()
  wipe = undefined
  if (!open) {
    solid.value = CLAMP_SOLID
    clear.value = 100
    return
  }
  const full = contentEl.value?.offsetHeight ?? 0
  const start = reduce.value || !full || !clampedHeight ? 100 : Math.min(100, (clampedHeight / full) * 100 - WIPE_EDGE)
  solid.value = start
  clear.value = start + WIPE_EDGE
  if (start >= 100) return
  wipe = animate(start, 100, { ...REVEAL, onUpdate: value => { solid.value = value; clear.value = value + WIPE_EDGE } })
}, { flush: 'post' })
onBeforeUnmount(() => wipe?.stop())
</script>

<template>
  <div data-slot="message-bubble-collapsible" :data-state="current ? 'open' : 'closed'" class="be-collapsible" :class="className">
    <div
      :id="contentId"
      ref="content"
      class="be-collapsible-content"
      :class="[contentClassName, { 'be-collapsible-clamped': !current }]"
      :style="{ '--be-collapsible-lines': collapsedLines, maskImage: mask, WebkitMaskImage: mask }"
    >
      <slot />
    </div>
    <button
      type="button"
      :aria-expanded="current"
      :aria-controls="contentId"
      class="be-collapsible-trigger"
      :class="triggerClassName"
      @click="toggle"
    >
      <span>{{ current ? (lessLabel ?? labels.showLess) : (moreLabel ?? labels.showMore) }}</span>
      <motion.span
        aria-hidden="true"
        class="be-collapsible-chevron"
        :animate="{ rotate: current ? 180 : 0 }"
        :transition="reduce ? { duration: 0 } : swapSpring"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </motion.span>
    </button>
  </div>
</template>

<style>
.be-collapsible { width: 100%; }
.be-collapsible-clamped {
  display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: var(--be-collapsible-lines, 4);
  overflow: hidden;
}
.be-collapsible-trigger {
  display: inline-flex; align-items: center; gap: .25rem; height: 1.75rem; margin-top: .5rem;
  border: 0; border-radius: 999px; padding-inline: .5rem; background: transparent;
  color: var(--beui-muted-foreground); font: inherit; font-size: .75rem; line-height: 1rem; font-weight: 500;
  cursor: pointer; outline: none; transition: background-color .15s, color .15s;
}
.be-collapsible-trigger:is(:hover, :focus-visible) { background: var(--beui-muted); color: var(--beui-foreground); }
.be-collapsible-trigger:focus-visible { box-shadow: 0 0 0 2px var(--beui-ring); }
.be-collapsible-chevron { display: inline-grid; place-items: center; }
.be-collapsible-chevron svg { width: .875rem; height: .875rem; }
</style>
