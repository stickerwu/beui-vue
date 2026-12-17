<script setup lang="ts">
import { animate, motion, useTransform, type MotionValue } from 'motion-v'
import { watch, type FunctionalComponent, type VNodeChild } from 'vue'
import {
  blurBetween,
  clamp01,
  DURATION,
  ICON_IN,
  JELLY_PRESS,
  JELLY_SQUASH,
  jellyAt,
  LABEL_IN,
  ramp,
  SURFACE_RANGE,
} from './liquid-action-menu'
import type { LiquidActionItem } from './LiquidActionMenu.vue'

/** One action pill: its outline, icon and label reveal as the drop lands. */
const props = defineProps<{
  item: LiquidActionItem
  open: boolean
  reduce: boolean
  /** This action's progress, shared with its drop in the goo layer. */
  progress: MotionValue<number>
  /** Seconds to wait before the move starts, from the stagger. */
  delay: number
  className?: string
}>()
const emit = defineEmits<{ pick: [] }>()

const Render: FunctionalComponent<{ content: VNodeChild }> = renderProps => renderProps.content

const PRESS_VARIANTS = {
  rest: { scaleX: 1, scaleY: 1 },
  pressed: { scaleX: 1.06, scaleY: 0.88 },
}

// The pill's outline fades in over its landed drop, then the icon and the label
// come out of a light blur; closing takes them away in reverse before the drop lifts off.
const opacity = useTransform(props.progress, p => (props.reduce ? clamp01(p) : ramp(p, SURFACE_RANGE)))
const iconOpacity = useTransform(props.progress, p => (props.reduce ? clamp01(p) : ramp(p, ICON_IN)))
const iconFilter = useTransform(props.progress, p => blurBetween(p, ICON_IN))
const labelOpacity = useTransform(props.progress, p => (props.reduce ? clamp01(p) : ramp(p, LABEL_IN)))
const labelFilter = useTransform(props.progress, p => blurBetween(p, LABEL_IN))
// The surface keeps the drop's jelly once the pill is up; icon and label sit on
// it unscaled, so text never warps.
const surfaceX = useTransform(props.progress, p => (props.reduce ? 1 : 1 + jellyAt(p)))
const surfaceY = useTransform(props.progress, p => (props.reduce ? 1 : 1 - jellyAt(p) * JELLY_SQUASH))

watch([() => props.open, () => props.reduce, () => props.delay], (_, __, onCleanup) => {
  const from = props.progress.get()
  const to = props.open ? 1 : 0
  // Turned around mid-flight: carry on from here at once, over the share of
  // the trip that is left, instead of waiting out the stagger.
  const midFlight = from > 0.001 && from < 0.999
  if (!midFlight && from === to) return
  const full = props.reduce ? 0.15 : DURATION
  const controls = animate(props.progress, to, {
    duration: midFlight ? full * Math.abs(to - from) : full,
    ease: 'linear',
    delay: props.reduce || midFlight ? 0 : props.delay,
  })
  onCleanup(() => controls.stop())
}, { immediate: true, flush: 'post' })
</script>

<template>
  <motion.button
    type="button"
    class="be-liquid-action"
    :class="className"
    :disabled="item.disabled"
    :style="{ opacity }"
    :initial="false"
    animate="rest"
    :while-press="reduce ? undefined : 'pressed'"
    @click="emit('pick')"
  >
    <!-- Press squash on the outer layer, landing jelly on the inner one; the two scales multiply. -->
    <motion.span aria-hidden="true" class="be-liquid-surface" :variants="PRESS_VARIANTS" :transition="JELLY_PRESS">
      <motion.span class="be-liquid-fill" :style="{ scaleX: surfaceX, scaleY: surfaceY }" />
    </motion.span>
    <motion.span
      v-if="item.icon != null && item.icon !== false"
      class="be-liquid-icon"
      :style="reduce ? undefined : { opacity: iconOpacity, filter: iconFilter }"
    >
      <Render :content="item.icon" />
    </motion.span>
    <motion.span :style="reduce ? undefined : { opacity: labelOpacity, filter: labelFilter }">
      {{ item.label }}
    </motion.span>
  </motion.button>
</template>

<style scoped>
.be-liquid-action {
  position: relative;
  isolation: isolate;
  display: inline-flex;
  height: 2.25rem;
  align-items: center;
  gap: .5rem;
  box-sizing: border-box;
  margin: 0;
  padding: 0 .875rem;
  border: 0;
  border-radius: 9999px;
  background: transparent;
  color: var(--beui-foreground);
  font: inherit;
  font-size: .875rem;
  line-height: 1.25rem;
  white-space: nowrap;
  cursor: pointer;
  outline: none;
}
.be-liquid-action:focus-visible { box-shadow: 0 0 0 2px var(--beui-ring); }
.be-liquid-action:disabled { pointer-events: none; color: var(--beui-muted-foreground); }
.be-liquid-action :deep(svg) { width: 1rem; height: 1rem; flex-shrink: 0; }
.be-liquid-surface { position: absolute; inset: 0; z-index: -10; }
.be-liquid-fill {
  position: absolute;
  inset: 0;
  border: 1px solid var(--beui-border-strong);
  border-radius: 9999px;
  background: var(--beui-background);
  transition: background-color .15s;
}
@media (hover: hover) {
  .be-liquid-action:hover .be-liquid-fill { background: var(--beui-muted); }
}
.be-liquid-icon { display: inline-flex; }
</style>
