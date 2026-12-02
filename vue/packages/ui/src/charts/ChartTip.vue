<script setup lang="ts">
import { nextTick, onBeforeUnmount, shallowRef, useTemplateRef, watch } from 'vue'
import { useDismiss } from '../core/dismiss'

/**
 * Chart tooltip surface. Mirrors the upstream `Tooltip` used with `anchorRef` + `followCursor`: it
 * follows the real pointer while one drives the chart, falls back to `anchorPoint` (fractions of the
 * anchor box) for keyboard focus, sits 12px (pointer) / 8px (point) from the reference, flips once
 * per session when it would leave the viewport, and shifts to keep an 8px margin. Pure geometry runs
 * once per frame; the entrance is the 180ms ease-out scale/fade of `TooltipSurface`.
 */
const { open, anchor = null, anchorPoint, side = 'top', id, followCursor = true, maxWidth } = defineProps<{
  open: boolean
  anchor?: Element | null
  anchorPoint?: { x: number; y: number }
  side?: 'top' | 'bottom' | 'left' | 'right'
  id?: string
  /** Track the real pointer over the anchor (default). Off: hang from the anchor box itself. */
  followCursor?: boolean
  /** CSS max-width of the surface, for content wider than the 16rem default. */
  maxWidth?: string
}>()
const emit = defineEmits<{ dismiss: [] }>()

const rendered = shallowRef(open)
const ready = shallowRef(false)
// Set by Escape: upstream's Tooltip closes at once for a key press instead of fading out.
const instant = shallowRef(false)
const positioner = useTemplateRef('positioner')
const origin = shallowRef('center bottom')
let cursor: { x: number; y: number } | null = null
let pointerFocus = false
type Side = 'top' | 'bottom' | 'left' | 'right'
const OPPOSITE: Record<Side, Side> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' }
const ORIGIN: Record<Side, string> = { top: 'center bottom', bottom: 'center top', left: 'right center', right: 'left center' }
let chosen: Side | null = null
let frame = 0

function place() {
  frame = 0
  const element = positioner.value
  if (!open || !anchor || !element) return
  const box = anchor.getBoundingClientRect()
  const sideways = side === 'left' || side === 'right'
  const px = cursor?.x ?? (anchorPoint || !sideways ? box.left + box.width * (anchorPoint?.x ?? 0.5) : side === 'left' ? box.left : box.right)
  const py = cursor?.y ?? (anchorPoint || sideways ? box.top + box.height * (anchorPoint?.y ?? 0.5) : side === 'top' ? box.top : box.bottom)
  const width = element.offsetWidth
  const height = element.offsetHeight
  const gap = cursor ? 12 : 8
  const pad = 8
  let resolved: Side = chosen ?? side
  const fits = (which: Side) => which === 'top' ? py - gap - height >= pad
    : which === 'bottom' ? py + gap + height <= window.innerHeight - pad
      : which === 'left' ? px - gap - width >= pad : px + gap + width <= window.innerWidth - pad
  if (!fits(resolved) && fits(OPPOSITE[resolved])) resolved = OPPOSITE[resolved]
  if (cursor) chosen = resolved
  const across = resolved === 'left' || resolved === 'right'
  const x = across ? (resolved === 'right' ? px + gap : px - gap - width) : Math.max(pad, Math.min(px - width / 2, window.innerWidth - pad - width))
  const y = across ? Math.max(pad, Math.min(py - height / 2, window.innerHeight - pad - height)) : resolved === 'top' ? py - gap - height : py + gap
  const ratio = window.devicePixelRatio || 1
  element.style.transform = `translate3d(${Math.round(x * ratio) / ratio}px, ${Math.round(y * ratio) / ratio}px, 0)`
  origin.value = ORIGIN[resolved]
  ready.value = true
}
function schedule() { if (!frame) frame = requestAnimationFrame(place) }

function point(event: PointerEvent) {
  if (event.type === 'pointermove' && event.pointerType === 'touch' && !event.buttons) return
  cursor = { x: event.clientX, y: event.clientY }
  if (event.type === 'pointerdown') pointerFocus = true
  schedule()
}
function keyboard() { cursor = null; pointerFocus = false; schedule() }
function focus() { if (!pointerFocus) cursor = null; pointerFocus = false; schedule() }
function leave() { cursor = null }
function scroll() { if (cursor && open) emit('dismiss'); else schedule() }

watch(() => [anchor, followCursor] as const, ([element, follow], _, cleanup) => {
  if (!element || !follow) return
  element.addEventListener('pointerenter', point as EventListener, { passive: true })
  element.addEventListener('pointermove', point as EventListener, { passive: true })
  element.addEventListener('pointerdown', point as EventListener, { passive: true })
  element.addEventListener('pointerleave', leave)
  element.addEventListener('pointercancel', leave)
  element.addEventListener('keydown', keyboard)
  element.addEventListener('focusin', focus)
  cleanup(() => {
    cursor = null
    element.removeEventListener('pointerenter', point as EventListener)
    element.removeEventListener('pointermove', point as EventListener)
    element.removeEventListener('pointerdown', point as EventListener)
    element.removeEventListener('pointerleave', leave)
    element.removeEventListener('pointercancel', leave)
    element.removeEventListener('keydown', keyboard)
    element.removeEventListener('focusin', focus)
  })
}, { immediate: true })

// Like the upstream Tooltip's dismissal: an open tip is a layer in the overlay stack (`core/layers.ts`), so
// Escape closes it wherever focus is, and only it: a chart inside a drawer or dialog needs a second Escape
// to close that. A press outside both the anchor and the tip closes it too. Each chart decides what closing
// means by handling `dismiss`.
useDismiss(() => open, reason => {
  // Escape is a key press, so the tip goes at once instead of fading out.
  if (reason === 'escape') instant.value = true
  emit('dismiss')
}, null, {
  ignore: node => Boolean(anchor?.contains(node) || positioner.value?.contains(node)),
  // Other overlays see only the tip as this layer, so a press on the chart still closes them.
  layerRef: positioner,
})

watch(() => open, value => {
  if (value) { rendered.value = true; chosen = null; instant.value = false; nextTick(schedule) }
  else chosen = null
})
watch(() => [anchorPoint?.x, anchorPoint?.y, side], schedule)
watch(positioner, (element, _, cleanup) => {
  if (!element) { ready.value = false; return }
  schedule()
  const resize = new ResizeObserver(schedule)
  resize.observe(element)
  window.addEventListener('scroll', scroll, true)
  window.addEventListener('resize', schedule)
  cleanup(() => { resize.disconnect(); window.removeEventListener('scroll', scroll, true); window.removeEventListener('resize', schedule) })
}, { flush: 'post' })
onBeforeUnmount(() => { if (frame) cancelAnimationFrame(frame) })
</script>

<template>
  <Teleport to="body">
    <span v-if="rendered" ref="positioner" class="chart-tip-position" :data-instant="instant || undefined" :style="{ visibility: ready ? 'visible' : 'hidden', '--chart-tip-origin': origin }" :inert="!open || undefined" :aria-hidden="!open || undefined">
      <Transition appear name="chart-tip" @after-leave="open || (rendered = false)">
        <span v-if="open" :id="id" role="tooltip" class="chart-tip" :style="maxWidth ? { maxWidth } : undefined"><slot /></span>
      </Transition>
    </span>
  </Teleport>
</template>

<style>
.chart-tip-position { position: fixed; left: 0; top: 0; z-index: 9999; width: max-content; max-width: calc(100vw - 16px); pointer-events: none; }
.chart-tip { display: block; box-sizing: border-box; max-width: min(16rem, calc(100vw - 16px)); white-space: normal; overflow-wrap: anywhere; padding: 4px 12px; border: 1px solid var(--beui-border); border-radius: 9999px; background: var(--beui-background); color: var(--beui-foreground); font-size: 12px; line-height: 16px; font-weight: 500; box-shadow: 0 8px 24px -8px rgb(0 0 0 / .16); transform-origin: var(--chart-tip-origin, center); }
.chart-tip-enter-active { transition: opacity .18s cubic-bezier(.16, 1, .3, 1), transform .18s cubic-bezier(.16, 1, .3, 1); }
.chart-tip-leave-active { transition: opacity .12s cubic-bezier(.16, 1, .3, 1), transform .12s cubic-bezier(.16, 1, .3, 1); }
.chart-tip-enter-from, .chart-tip-leave-to { opacity: 0; transform: scale(.97); }
/* Escape is a key press, so the tip goes at once. */
.chart-tip-position[data-instant] .chart-tip-leave-active { transition-duration: 0s; }
@media (prefers-reduced-motion: reduce) { .chart-tip-enter-from, .chart-tip-leave-to { transform: none; } }
</style>
