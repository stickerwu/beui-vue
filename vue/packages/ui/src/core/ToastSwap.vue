<script setup lang="ts">
import { AnimatePresence, motion } from 'motion-v'
import { inject } from 'vue'
import { SWAP, toastPinKey } from './toast-island'

// One piece of a toast (its icon, title or description) that morphs in place
// when the toast changes: the new one rises in out of a blur while the old one
// drifts up and away. `id` names the content; a new id is a swap.
defineProps<{ id: string; reduce: boolean; flex?: boolean }>()
const pin = inject(toastPinKey, () => {})
</script>

<template>
  <AnimatePresence mode="popLayout" :initial="false">
    <motion.span
      :key="id"
      data-toast-pop="start"
      class="be-swap"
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
/* A flex box, not a block: a block lines the icon up on the text baseline,
   which leaves it off centre in the chip. */
.be-swap[data-flex] { display: flex; align-items: center; justify-content: center; }
</style>
