<script setup lang="ts">
/**
 * Crossfades one status icon into the next with a little scale and a 2px blur, so the change reads as
 * one icon morphing rather than two crossing (the upstream `IconSwap`). Reduced motion keeps the fade
 * and drops the scale.
 */
import { AnimatePresence, motion } from 'motion-v'
import { computed } from 'vue'
import { useReducedMotion } from '../core/reduced-motion'
import { swapSpring } from '../core/motion'

defineOptions({ inheritAttrs: false })
defineProps<{
  /** Changes whenever the icon should change (copy to copied, running to done). */
  id: string
}>()
defineSlots<{ default?(): unknown }>()
const reduce = useReducedMotion()
const hidden = computed(() => reduce.value ? { opacity: 0 } : { opacity: 0, scale: 0.6, filter: 'blur(2px)' })
const shown = { opacity: 1, scale: 1, filter: 'blur(0px)' }
const transition = computed(() => reduce.value ? { duration: 0.12 } : swapSpring)
</script>

<template>
  <AnimatePresence mode="popLayout" :initial="false">
    <motion.span :key="id" v-bind="$attrs" class="be-icon-swap" :initial="hidden" :animate="shown" :exit="hidden" :transition="transition"><slot /></motion.span>
  </AnimatePresence>
</template>

<style scoped>
.be-icon-swap { display: grid; place-items: center; }
</style>
