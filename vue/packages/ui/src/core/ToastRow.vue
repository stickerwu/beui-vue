<script setup lang="ts">
import { motion, type PanInfo } from 'motion-v'
import { computed, nextTick, shallowRef } from 'vue'
import ToastItem from './ToastItem.vue'
import { CONTENT_IN, FADE, FOLD, injectToastContext, swiped } from './toast-island'
import type { AnimatedToast } from './toasts'

// One toast in the island's list: its own close, and a swipe of its own.
const props = defineProps<{
  toast: AnimatedToast
  /** The collapsed card counts the toasts waiting behind it. */
  others: number
  /** Rows swipe on their own only in the open list; the collapsed island swipes whole. */
  swipe: boolean
  /**
   * The ids of every row, in order. Unused in the render: a change re-renders
   * each row, so each measures its place before the list moves, as every React
   * row does when the island re-renders.
   */
  order: string
}>()

const ctx = injectToastContext()
const flung = shallowRef<-1 | 0 | 1>(0)
const canSwipe = computed(() => props.swipe && props.toast.dismissible !== false && Boolean(ctx.dismiss))

const exit = computed(() => (ctx.reduce || !flung.value
  ? { opacity: 0, transition: FADE }
  : { opacity: 0, x: flung.value * 160, transition: FOLD }))

async function onDragEnd(_event: PointerEvent, info: PanInfo) {
  if (!canSwipe.value || !swiped(info)) return
  const id = props.toast.id
  flung.value = info.offset.x < 0 ? -1 : 1
  // Let the row render its fling before it leaves: the exit it plays is the
  // one it had when the list dropped it.
  await nextTick()
  ctx.dismiss?.(id)
}
</script>

<template>
  <motion.li
    class="be-toast-row"
    :class="ctx.classNames?.item"
    :data-toast-id="toast.id"
    layout="position"
    :initial="ctx.reduce ? { opacity: 0 } : { opacity: 0, y: 6 }"
    :animate="{ opacity: 1, x: 0, y: 0 }"
    :exit="exit"
    :transition="ctx.reduce ? FADE : CONTENT_IN"
    :drag="canSwipe ? 'x' : false"
    :drag-constraints="{ left: 0, right: 0 }"
    :drag-elastic="0.2"
    @drag-end="onDragEnd">
    <ToastItem :toast="toast" :others="others" />
  </motion.li>
</template>

<style scoped>
.be-toast-row { position: relative; margin: 0; list-style: none; background: var(--beui-card); }
</style>
