<script setup lang="ts">
import { AnimatePresence, motion } from 'motion-v'
import { computed } from 'vue'
import { easeOut } from '../../core/motion'
import { useSelectContext } from './select-context'

// The label rolls when the value changes: the old one rises out, faster than the new one rises in, with a 2px
// blur that hides the overlap.
const LABEL_IN = { duration: 0.18, ease: easeOut } as const
const LABEL_OUT = { duration: 0.12, ease: easeOut } as const
const INSTANT = { duration: 0 } as const
const FADE = { duration: 0.12 } as const

const props = defineProps<{
  /** Shown while nothing is selected. Defaults to `labels.valuePlaceholder` ("Select"). */
  placeholder?: string
}>()

const ctx = useSelectContext('SelectValue')
const label = computed(() => ctx.labelFor(ctx.value.value))
const text = computed(() => label.value ?? props.placeholder ?? ctx.strings.value.valuePlaceholder)
// A pick from the keyboard swaps the label at once; reduced motion keeps a short crossfade without the travel.
const still = computed(() => ctx.instant.value || ctx.reduce.value)
const swap = computed(() => ctx.instant.value ? INSTANT : ctx.reduce.value ? FADE : LABEL_IN)
const initial = computed(() => still.value ? { opacity: 0 } : { opacity: 0, y: '70%', filter: 'blur(2px)' })
const exit = computed(() => still.value
  ? { opacity: 0, transition: swap.value }
  : { opacity: 0, y: '-70%', filter: 'blur(2px)', transition: LABEL_OUT })
</script>

<template>
  <!-- Both labels share one grid cell, so the outgoing one never takes space or moves the chevron, and both
       truncate the same way. -->
  <span class="be-select-value">
    <AnimatePresence :initial="false">
      <motion.span
        :key="text" class="be-select-label" :data-placeholder="label ? undefined : ''"
        :initial="initial" :animate="{ opacity: 1, y: '0%', filter: 'blur(0px)' }" :exit="exit" :transition="swap"
      >{{ text }}</motion.span>
    </AnimatePresence>
  </span>
</template>

<style scoped>
.be-select-value { display: grid; min-width: 0; flex: 1 1 0%; overflow: hidden; text-align: left; }
.be-select-label { grid-column-start: 1; grid-row-start: 1; display: block; overflow: hidden; color: var(--beui-foreground); text-overflow: ellipsis; white-space: nowrap; }
.be-select-label[data-placeholder] { color: var(--beui-muted-foreground); }
</style>
