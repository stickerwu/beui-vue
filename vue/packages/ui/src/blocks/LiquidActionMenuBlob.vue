<script setup lang="ts">
import type { MotionValue } from 'motion-v'
import { useTemplateRef, watch } from 'vue'
import { blobStyleAt, type Box, type Geometry } from './liquid-action-menu'

/**
 * One action's drop in the goo layer. It covers the root and is clipped to the
 * drop's outline each frame, so the outline keeps exact round ends.
 */
const props = defineProps<{
  progress: MotionValue<number>
  geo: Geometry
  target: Box
}>()

const blob = useTemplateRef<HTMLElement>('blob')

// Written straight to the element each frame, outside Vue's render.
watch([blob, () => props.geo, () => props.target, () => props.progress], ([element], _, onCleanup) => {
  if (!element) return
  const write = (p: number) => {
    const style = blobStyleAt(props.geo, props.target, p)
    element.style.clipPath = style.clipPath
    element.style.backgroundColor = style.backgroundColor
    element.style.visibility = style.visibility
  }
  write(props.progress.get())
  onCleanup(props.progress.on('change', write))
}, { flush: 'post' })
</script>

<template>
  <div ref="blob" class="be-liquid-blob" />
</template>

<style scoped>
.be-liquid-blob { position: absolute; inset: 0; }
</style>
