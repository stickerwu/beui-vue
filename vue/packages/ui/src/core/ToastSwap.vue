<script setup lang="ts">
import { AnimatePresence, motion } from 'motion-v'
import { inject } from 'vue'
import { SWAP, toastPinKey } from './toast-island'

// One piece of a toast (its icon, title or description) that morphs in place
// when the toast changes: the new one rises in out of a blur while the old one
// drifts up and away. `id` names the content; a new id is a swap.
defineProps<{ id: string; reduce: boolean; flex?: boolean; clamp?: boolean }>()
const pin = inject(toastPinKey, () => {})
</script>

<template>
  <AnimatePresence mode="popLayout" :initial="false">
    <motion.span
      :key="id"
      data-toast-pop="start"
      class="be-swap"
      :class="{ 'be-swap-clamp': clamp }"
      :data-flex="flex || undefined"
      :initial="reduce ? { opacity: 0 } : { opacity: 0, y: 6, filter: 'blur(4px)' }"
      :animate="reduce ? { opacity: 1 } : { opacity: 1, y: 0, filter: 'blur(0px)' }"
      :exit="reduce ? { opacity: 0 } : { opacity: 0, y: -6, filter: 'blur(4px)' }"
      :transition="SWAP"
      @vue:unmounted="pin">
      <slot />
    </motion.span>
  </AnimatePresence>
</template>

<style scoped>
.be-swap { display: block; min-width: 0; }
/* Two lines on the block that holds the text; a long unbroken key wraps
   inside instead of widening the pill. */
.be-swap-clamp {
  display: -webkit-box;
  overflow: hidden;
  overflow-wrap: break-word;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
}
/* A flex box, not a block: a block lines the icon up on the text baseline,
   which leaves it off centre in the chip. */
.be-swap[data-flex] { display: flex; align-items: center; justify-content: center; }
</style>
