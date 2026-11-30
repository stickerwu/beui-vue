<script setup lang="ts">
/**
 * A bordered card whose edge glides when its content grows or shrinks, without animating height
 * (the upstream `ClipResizeFrame`). The layout changes at once; a clip on the card hides the
 * difference and slides it away. The border is the 1px gap between two clipped layers (the frame in
 * the border colour, the surface inside it), so the border travels with the edge instead of being
 * clipped off.
 */
import { animate } from 'motion-v'
import { computed, onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { easeOut, morphSpring } from '../core/motion'
import { useReducedMotion } from '../core/reduced-motion'

const props = withDefaults(defineProps<{
  /**
   * Which size follows the content. "y": the bottom (or top) edge glides as the height changes.
   * "x": both ends glide in or out from the centre as the width changes, on a morph spring, for
   * pills and chips. Default: "y"
   */
  axis?: 'x' | 'y'
  /**
   * With axis "y", which edge moves. "top" is for a panel anchored at its bottom, such as a list
   * opening above an input: its top edge glides and its content stays against the bottom.
   * Default: "bottom"
   */
  edge?: 'top' | 'bottom'
  /** Outer corner radius in px. The surface inside uses one less. Default: 16 */
  radius?: number
  /** Classes for the content box (padding goes here). From a scoped parent, reach it with `:deep()`. */
  contentClass?: string
}>(), { axis: 'y', edge: 'bottom', radius: 16 })
defineSlots<{ default?(): unknown }>()

// The bottom edge glides to the new size; a little quicker when shrinking, since the content inside
// has already gone.
const GROW = { duration: 0.3, ease: easeOut } as const
const SHRINK = { duration: 0.24, ease: easeOut } as const

const reduce = useReducedMotion()
const horizontal = computed(() => props.axis === 'x')
const fromTop = computed(() => !horizontal.value && props.edge === 'top')
const frameEl = useTemplateRef<HTMLElement>('frame')
const surfaceEl = useTemplateRef<HTMLElement>('surface')
const contentEl = useTemplateRef<HTMLElement>('content')

// `value` is how much of the surface (px) is hidden right now: at the moving edge, or split evenly
// between the two ends.
function clip(value: number, round: number) {
  return horizontal.value
    ? `inset(0 ${value / 2}px 0 ${value / 2}px round ${round}px)`
    : fromTop.value
      ? `inset(${value}px 0 0 0 round ${round}px)`
      : `inset(0 0 ${value}px 0 round ${round}px)`
}

let teardown: (() => void) | undefined

function start() {
  teardown?.()
  teardown = undefined
  const frame = frameEl.value
  const surface = surfaceEl.value
  const content = contentEl.value
  if (!frame || !surface || !content || typeof ResizeObserver === 'undefined') return

  const isX = horizontal.value
  const side = isX ? 'width' : 'height'
  const measure = () => isX ? content.offsetWidth : content.offsetHeight
  let last = measure()
  // While shrinking, the surface keeps its old size so the edge has somewhere to glide from; null
  // when the surface sizes to its content.
  let held: number | null = null
  let gap = 0
  let controls: ReturnType<typeof animate> | undefined

  // Written straight to the elements, so the clip lands in the same frame as the content change.
  const paint = (value: number) => {
    gap = value
    const on = Math.abs(value) > 0.5
    frame.style.clipPath = on ? clip(value, props.radius) : ''
    surface.style.clipPath = on ? clip(value, props.radius - 1) : ''
  }
  const release = () => {
    held = null
    surface.style[side] = ''
    paint(0)
  }

  // Runs after layout and before paint, so the held size lands in the same frame as the content
  // change: the edge never jumps.
  const observer = new ResizeObserver(() => {
    const next = measure()
    if (next === last) return
    const visible = (held ?? last) - gap
    last = next
    controls?.stop()

    if (reduce.value) {
      release()
      return
    }

    const from = Math.max(next, visible)
    held = from > next ? from : null
    surface.style[side] = held === null ? '' : `${held}px`
    paint(from - visible)
    controls = animate(from - visible, from - next, {
      ...(isX ? morphSpring : next < visible ? SHRINK : GROW),
      onUpdate: paint,
      // The edge has reached the content: hand the size back to layout.
      onComplete: () => {
        if (held !== null) release()
        else paint(0)
      },
    })
  })
  observer.observe(content)
  teardown = () => {
    observer.disconnect()
    controls?.stop()
    release()
  }
}

onMounted(start)
watch([reduce, horizontal], start, { flush: 'post' })
onBeforeUnmount(() => { teardown?.(); teardown = undefined })
</script>

<template>
  <div ref="frame" class="be-clip" :class="{ 'be-clip-x': horizontal }" :style="{ borderRadius: `${radius}px` }">
    <!-- Held wider than its content while shrinking, the surface keeps the content centred, so the two ends close in on it evenly. Held taller than its content, a top-edge surface keeps the content against its anchored bottom. -->
    <div ref="surface" class="be-clip-surface" :class="{ 'be-clip-x': horizontal, 'be-clip-top': fromTop }" :style="{ borderRadius: `${radius - 1}px` }">
      <div ref="content" class="be-clip-content" :class="[{ 'be-clip-x': horizontal }, contentClass]"><slot /></div>
    </div>
  </div>
</template>

<style scoped>
.be-clip { box-sizing: border-box; padding: 1px; background: var(--beui-border); }
.be-clip.be-clip-x { width: fit-content; }
.be-clip-surface { overflow: hidden; background: var(--beui-background); }
.be-clip-surface.be-clip-x { display: flex; justify-content: center; }
.be-clip-surface.be-clip-top { display: flex; flex-direction: column; justify-content: flex-end; }
.be-clip-content.be-clip-x { width: max-content; flex-shrink: 0; }
</style>
