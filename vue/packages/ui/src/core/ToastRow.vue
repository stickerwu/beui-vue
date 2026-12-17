<script setup lang="ts">
import { AnimatePresence, motion, type PanInfo } from 'motion-v'
import { computed, inject, shallowRef } from 'vue'
import ToastBody from './ToastBody.vue'
import { ENTER, EXIT, FADE, flingOf, injectToastContext, RISE, SHRINK, swipeOf, toastExitKey, TUCK } from './toast-island'
import type { AnimatedToast, ToastSwipeDirection } from './toasts'

// One toast in the stack, with the back layers behind it when it is in front.
const props = defineProps<{
  toast: AnimatedToast
  /** 0 is the newest toast, at the anchored edge. */
  depth: number
  /** Just arrived, rather than already in the stack. */
  fresh: boolean
  backLayers: number
  /** +1 when the stack grows up from the bottom edge, -1 when it hangs from the top. */
  edge: 1 | -1
  directions: readonly ToastSwipeDirection[]
  /**
   * The ids of every row, in order. Unused in the render: a change re-renders
   * each row, so each measures its place before the list moves, as every React
   * row does when the stack re-renders.
   */
  order: string
}>()

const ctx = injectToastContext()
const exitState = inject(toastExitKey, { ids: new Set<string>() })
const flung = shallowRef<{ x: number, y: number } | null>(null)

const canSwipe = computed(() => props.toast.dismissible !== false && Boolean(ctx.dismiss))
const horizontal = computed(() => props.directions.includes('left') || props.directions.includes('right'))
const vertical = computed(() => props.directions.includes('top') || props.directions.includes('bottom'))
const drag = computed(() => {
  if (!canSwipe.value) return false
  if (horizontal.value && vertical.value) return true
  return horizontal.value ? 'x' : vertical.value ? 'y' : false
})
const richColors = computed(() => props.toast.richColors ?? ctx.richColors)

const tucked = computed(() => ({ opacity: 0, y: -TUCK * props.edge, scale: 1 - SHRINK }))
const initial = computed(() => {
  if (ctx.reduce) return { opacity: 0 }
  if (props.fresh && props.depth === 0) return { opacity: 0, y: RISE * props.edge }
  if (props.depth === 0) return tucked.value
  // Fanning out: each toast slides out from behind the one in front.
  return { opacity: 0, y: RISE * 1.5 * props.edge, scale: 1 - SHRINK }
})

// Resolved when the row leaves, with the stack's state at that moment: the
// props above are from the last render the row had, before the list dropped it.
const variants = {
  exit: (state: { ids: Set<string> }) => {
    if (ctx.reduce) return { opacity: 0, transition: FADE }
    if (flung.value) return { opacity: 0, ...flung.value, transition: EXIT }
    // Still in the stack: the front toast steps back for a newer one, and a row
    // of the open list folds back behind the front.
    if (state.ids.has(props.toast.id)) {
      return props.depth === 0
        ? { ...tucked.value, transition: EXIT }
        : { opacity: 0, y: RISE * 1.5 * props.edge, scale: 1 - SHRINK, transition: EXIT }
    }
    // Dismissed or timed out: it drops back the way it came in.
    return { opacity: 0, y: RISE * props.edge, transition: EXIT }
  },
}

function onDragEnd(_event: PointerEvent, info: PanInfo) {
  if (!canSwipe.value) return
  const direction = swipeOf(info, props.directions)
  if (!direction) return
  flung.value = flingOf(direction)
  ctx.close(props.toast)
}

const layers = computed(() => Array.from({ length: props.backLayers }, (_, index) => props.backLayers - index))
</script>

<template>
  <motion.li
    class="be-toast-row"
    :class="ctx.classNames?.item"
    :data-toast-id="toast.id"
    :data-drag="drag === true ? 'both' : drag || undefined"
    :layout="ctx.reduce ? false : 'position'"
    :initial="initial"
    :animate="{ opacity: 1, x: 0, y: 0, scale: 1 }"
    exit="exit"
    :variants="variants"
    :custom="exitState"
    :transition="ctx.reduce ? FADE : ENTER"
    :drag="drag"
    :drag-direction-lock="drag === true"
    :drag-constraints="{ left: 0, right: 0, top: 0, bottom: 0 }"
    :drag-elastic="{
      left: directions.includes('left') ? 0.4 : 0.04,
      right: directions.includes('right') ? 0.4 : 0.04,
      top: directions.includes('top') ? 0.4 : 0.04,
      bottom: directions.includes('bottom') ? 0.4 : 0.04,
    }"
    :style="{ transformOrigin: edge === 1 ? 'bottom center' : 'top center' }"
    @drag-end="onDragEnd">
    <AnimatePresence :initial="false">
      <!-- Farthest first, so each layer paints behind the one nearer the front. -->
      <motion.div
        v-for="level in layers"
        :key="level"
        aria-hidden="true"
        class="be-toast-back"
        :data-status="toast.status ?? 'neutral'"
        :data-rich="richColors || undefined"
        :data-shape="toast.description ? 'card' : 'pill'"
        :initial="{ opacity: 0, y: 0, scale: 1 }"
        :animate="{ opacity: level === 1 ? 1 : 0.6, y: -TUCK * level * edge, scale: 1 - SHRINK * level }"
        :exit="{ opacity: 0, y: 0, scale: 1, transition: EXIT }"
        :transition="ctx.reduce ? { duration: 0 } : ENTER"
        :style="{ transformOrigin: edge === 1 ? 'top center' : 'bottom center' }" />
    </AnimatePresence>
    <div class="be-toast-front">
      <ToastBody :toast="toast" />
    </div>
  </motion.li>
</template>

<style scoped>
.be-toast-row { pointer-events: auto; position: relative; max-width: 100%; margin: 0; list-style: none; touch-action: pan-y; }
/* A vertical swipe needs the touch for itself; a sideways one leaves scrolling to the page. */
.be-toast-row[data-drag=both], .be-toast-row[data-drag=y] { touch-action: none; }
/* Scaled from the edge that peeks out, so each layer shows exactly TUCK px. */
.be-toast-back {
  position: absolute; inset: 0; box-sizing: border-box;
  border: 1px solid var(--beui-border-strong); background: var(--beui-background); border-radius: 9999px;
}
.be-toast-back[data-shape=card] { border-radius: 1rem; }
.be-toast-back[data-rich][data-status=success] { border-color: color-mix(in oklab, var(--be-toast-success) 30%, transparent); background: color-mix(in oklab, var(--be-toast-success) 12%, var(--beui-background)); }
.be-toast-back[data-rich][data-status=info] { border-color: color-mix(in oklab, var(--beui-primary) 30%, transparent); background: color-mix(in oklab, var(--beui-primary) 10%, var(--beui-background)); }
.be-toast-back[data-rich][data-status=warning] { border-color: color-mix(in oklab, var(--be-toast-warning) 35%, transparent); background: color-mix(in oklab, var(--be-toast-warning) 14%, var(--beui-background)); }
.be-toast-back[data-rich][data-status=error] { border-color: color-mix(in oklab, var(--beui-destructive) 30%, transparent); background: color-mix(in oklab, var(--beui-destructive) 10%, var(--beui-background)); }
.be-toast-front { position: relative; }
</style>
