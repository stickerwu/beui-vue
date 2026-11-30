<script setup lang="ts">
import { AnimatePresence, motion } from 'motion-v'
import { computed, onMounted, shallowRef, watch } from 'vue'
import { easeOut } from '../../core/motion'
import PresenceGate from '../../layout/PresenceGate.vue'
import { useContextRoot } from './context-shared'
import { VIEWPORT_PADDING, clamp } from './menu-shared'
import { enabledItems, useMenuNavigation } from './use-menu-navigation'
import './menu.css'

// Mounted only while open: a closed menu leaves nothing on the page. It opens
// as a small rounded rect at the click point that grows to full size on one
// ease, and folds back into that point on the way out. Port of `ContextMenuContent`.
defineOptions({ inheritAttrs: false })
const props = defineProps<{
  /** Accessible name of the menu. Overrides the root's `label`. */
  ariaLabel?: string
}>()
const MORPH_DURATION = 0.3
const EXIT_DURATION = 0.2
const CLIP_SHOWN = 'inset(0px 0px 0px 0px round 12px)'
const root = useContextRoot('ContextMenuContent')
const navigate = useMenuNavigation(root.open, root.invocation)
const mounted = shallowRef(false)
const position = shallowRef({ ...root.point.value })
const origin = shallowRef({ x: 0, y: 0 })
const size = shallowRef({ width: 0, height: 0 })
const morphReady = shallowRef(false)

onMounted(() => { mounted.value = true })

function setContent(node: unknown) {
  const el = (node as { $el?: HTMLElement } | null)?.$el ?? (node as HTMLElement | null)
  root.contentEl.value = el instanceof HTMLElement ? el : null
}

function collapsedClip(from: { x: number; y: number }, extent: { width: number; height: number }) {
  const half = 8
  const top = clamp(from.y - half, 0, extent.height)
  const right = clamp(extent.width - from.x - half, 0, extent.width)
  const bottom = clamp(extent.height - from.y - half, 0, extent.height)
  const left = clamp(from.x - half, 0, extent.width)
  return `inset(${top}px ${right}px ${bottom}px ${left}px round 10px)`
}

const instant = computed(() => root.reduce.value || root.modality.value === 'keyboard')

// A fresh panel starts at the new point before it is measured, as a freshly
// mounted one does upstream; the measure below then clamps it into the viewport.
watch(root.invocation, () => { position.value = { ...root.point.value } })

// Runs for each invocation, and again when the menu reopens during its exit.
watch([root.open, root.point, root.invocation, instant, mounted], (_now, _prev, cleanup) => {
  if (!root.open.value) {
    // The next panel starts from scratch, as a freshly mounted one would.
    morphReady.value = false
    origin.value = { x: 0, y: 0 }
    size.value = { width: 0, height: 0 }
    return
  }
  const content = root.contentEl.value
  if (!content) return
  const rect = content.getBoundingClientRect()
  const point = root.point.value
  const left = Math.max(VIEWPORT_PADDING, Math.min(Math.max(point.x, VIEWPORT_PADDING), window.innerWidth - rect.width - VIEWPORT_PADDING))
  const top = Math.max(VIEWPORT_PADDING, Math.min(Math.max(point.y, VIEWPORT_PADDING), window.innerHeight - rect.height - VIEWPORT_PADDING))
  position.value = { x: left, y: top }
  size.value = { width: rect.width, height: rect.height }
  origin.value = {
    x: clamp(point.x - left, 12, Math.max(12, rect.width - 12)),
    y: clamp(point.y - top, 12, Math.max(12, rect.height - 12)),
  }
  morphReady.value = false
  if (instant.value) { morphReady.value = true; return }
  // Let the measured collapsed clip paint once before expanding it. Without
  // this preparation frame, the first invocation can batch both states and
  // appear at full size without the morph.
  let openFrame = 0
  const prepareFrame = requestAnimationFrame(() => { openFrame = requestAnimationFrame(() => { morphReady.value = true }) })
  cleanup(() => { cancelAnimationFrame(prepareFrame); cancelAnimationFrame(openFrame) })
}, { flush: 'post', immediate: true })

watch([root.open, mounted], (_now, _prev, cleanup) => {
  if (!root.open.value || !mounted.value) return
  const frame = requestAnimationFrame(() => { enabledItems(root.contentEl.value)[0]?.focus({ preventScroll: true }) })
  cleanup(() => cancelAnimationFrame(frame))
}, { flush: 'post', immediate: true })

function onKeydown(event: KeyboardEvent) {
  // Set before the key moves focus, so the highlight it lands on jumps.
  root.setGlide(false)
  if (event.key === 'Escape') {
    // A layer opened above the panel (a tooltip on one of its rows) answers
    // first; the menu stays until it is the innermost open layer.
    if (!root.isEscapeOwner(event)) return
    event.preventDefault()
    root.closeFromKey()
    root.triggerEl.value?.focus()
    return
  }
  if (event.key === 'Tab') { root.closeFromKey(); return }
  navigate(event, root.contentEl.value)
}
function onPointermove(event: PointerEvent) {
  if (event.pointerType !== 'touch') root.setGlide(true)
}

function timing(duration: number) {
  return root.modality.value === 'keyboard'
    ? { duration: 0 }
    : root.reduce.value
      ? { duration: 0.1, ease: easeOut }
      : { duration, ease: easeOut }
}
const animate = computed(() => ({
  opacity: morphReady.value ? 1 : 0,
  clipPath: instant.value || morphReady.value ? CLIP_SHOWN : collapsedClip(origin.value, size.value),
}))
const transition = computed(() => timing(MORPH_DURATION))
// A leaving panel is never rendered again, so its exit reads the key flag from
// the AnimatePresence `custom`: a menu closed from a key goes at once, any
// other close folds back into the point it opened from, faster than it grew.
const variants = computed(() => {
  const hidden = instant.value ? CLIP_SHOWN : collapsedClip(origin.value, size.value)
  return {
    gone: (fromKey = false) => fromKey
      ? { opacity: 0, clipPath: CLIP_SHOWN, transition: { duration: 0 } }
      : { opacity: 0, clipPath: hidden, transition: root.reduce.value ? { duration: 0.1, ease: easeOut } : { duration: EXIT_DURATION, ease: easeOut } },
  }
})
</script>

<template>
  <Teleport v-if="mounted" to="body">
    <AnimatePresence :custom="root.modality.value === 'keyboard'">
      <PresenceGate v-if="root.open.value" key="menu" v-slot="{ gate }">
        <!-- The panel's clip-path would cut a box-shadow, so the wrapper draws
             the system's one panel shadow as a drop-shadow instead. -->
        <div
          data-context-menu-portal="" class="be-ctx-portal" :inert="gate.inert"
          :style="{ ...gate.style, left: `${position.x}px`, top: `${position.y}px` }"
        >
          <motion.div
            v-bind="$attrs" :ref="setContent" :id="root.menuId" :data-level="root.menuId" role="menu"
            :aria-label="props.ariaLabel ?? ($attrs['aria-label'] as string | undefined) ?? root.label.value"
            :data-morph-ready="morphReady ? 'true' : 'false'" tabindex="-1" class="be-ctx-panel"
            :initial="false" :animate="animate" :transition="transition" :variants="variants" exit="gone"
            @keydown="onKeydown" @pointermove="onPointermove" @contextmenu.prevent
          >
            <slot />
          </motion.div>
        </div>
      </PresenceGate>
    </AnimatePresence>
  </Teleport>
</template>
