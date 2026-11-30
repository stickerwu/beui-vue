<script setup lang="ts">
/**
 * Shared reveal for collapsible agent content: a clip, fade and short drop, never an animated height
 * (the upstream `AgentDisclosure`). The box takes its height as soon as it opens and gives it up only
 * once the closing reveal has played, so the exit is seen and mirrors the entrance.
 */
import { motion } from 'motion-v'
import { useReducedMotion } from '../core/reduced-motion'
import { computed, shallowRef, watch } from 'vue'
import { easeOut } from '../core/motion'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{ open: boolean, openHeight?: string | number }>(), { openHeight: 'auto' })
const emit = defineEmits<{ animationComplete: [definition: unknown] }>()
const reduce = useReducedMotion()
// True once the closing reveal has finished: only then does the box give up its height.
const collapsed = shallowRef(!props.open)
// Sync, so the box already has its height in the render that opens it.
watch(() => props.open, open => { if (open) collapsed.value = false }, { flush: 'sync' })
const animate = computed(() => reduce.value
  ? { opacity: props.open ? 1 : 0 }
  : { opacity: props.open ? 1 : 0, clipPath: props.open ? 'inset(0 0 0% 0)' : 'inset(0 0 100% 0)', y: props.open ? 0 : -4 })
const transition = computed(() => ({ duration: reduce.value ? 0 : props.open ? 0.22 : 0.14, ease: easeOut }))
const openHeight = computed(() => typeof props.openHeight === 'number' ? `${props.openHeight}px` : props.openHeight)
const height = computed(() => props.open || !collapsed.value ? openHeight.value : '0px')
function done(definition: unknown) {
  if (!props.open) collapsed.value = true
  emit('animationComplete', definition)
}
</script>

<template>
  <motion.div v-bind="$attrs" class="be-reveal" :aria-hidden="!open" :inert="!open" :initial="false" :animate="animate" :transition="transition" :style="{ height, pointerEvents: open ? undefined : 'none', transformOrigin: 'top' }" @animation-complete="done"><slot /></motion.div>
</template>

<style scoped>
.be-reveal { overflow: hidden; }
</style>
