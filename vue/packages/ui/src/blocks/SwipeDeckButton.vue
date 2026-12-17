<script setup lang="ts">
import { motion } from 'motion-v'
import { pressSpring } from '../core/motion'
import { useReducedMotion } from '../core/reduced-motion'
import Tooltip from '../controls/tooltip/Tooltip.vue'

/** One round control under `SwipeDeck`: pass, undo or like. */
defineProps<{
  label: string
  disabled: boolean
  tone: 'pass' | 'undo' | 'like'
  size: 'lg' | 'sm'
}>()

const emit = defineEmits<{ press: [] }>()
const reduce = useReducedMotion()
</script>

<template>
  <Tooltip :content="label" side="bottom">
    <motion.button
      type="button"
      :aria-label="label"
      :disabled="disabled"
      class="be-deck-btn"
      :class="[`tone-${tone}`, `size-${size}`]"
      :while-press="reduce || disabled ? undefined : { scale: 0.92 }"
      :transition="pressSpring"
      @click="emit('press')"
    >
      <slot />
    </motion.button>
  </Tooltip>
</template>

<style scoped>
.be-deck-btn {
  display: grid; place-items: center; padding: 0; border: 1px solid var(--beui-border); border-radius: 9999px;
  background: var(--beui-background); color: var(--beui-muted-foreground); font: inherit; outline: none; cursor: pointer;
  transition: color .15s;
}
.be-deck-btn.size-lg { width: 3rem; height: 3rem; }
.be-deck-btn.size-sm { width: 2.25rem; height: 2.25rem; }
.be-deck-btn:focus-visible { box-shadow: 0 0 0 2px var(--beui-background), 0 0 0 4px var(--beui-ring); }
.be-deck-btn:disabled { pointer-events: none; opacity: .4; }
@media (hover: hover) {
  .be-deck-btn.tone-pass:hover { color: var(--beui-destructive); }
  .be-deck-btn.tone-like:hover { color: var(--beui-success, oklch(59.6% .145 163.225)); }
  .be-deck-btn.tone-undo:hover { color: var(--beui-foreground); }
}
</style>
