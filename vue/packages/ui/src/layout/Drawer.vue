<script lang="ts">
/** English defaults. Override per instance with `labels`. */
export const drawerMessages = { close: 'Close' }
export type DrawerMessages = typeof drawerMessages
</script>

<script setup lang="ts">
import { AnimatePresence, motion, useDragControls, type PanInfo } from 'motion-v'
import { useReducedMotion } from '../core/reduced-motion'
import { computed, onMounted, shallowRef, useAttrs, useTemplateRef } from 'vue'
import { easeDrawer, easeOut } from '../core/motion'
import PresenceGate from './PresenceGate.vue'
import { elementOf } from '../core/focusable'
import { useFocusTrap } from '../core/focus-trap'
import { useScrollLock } from '../core/scroll-lock'

// The iOS sheet curve: one clean deceleration in, and a shorter one out, so
// the panel leaves faster than it arrives.
const SLIDE_IN = { duration: 0.45, ease: easeDrawer } as const
const SLIDE_OUT = { duration: 0.3, ease: easeDrawer } as const
// A flick this fast (px/s) toward the edge closes it, however short.
const FLING = 500
// Or a drag past this share of the panel's width.
const DISMISS_SHARE = 0.35
// A swipe never starts on something the finger is using.
const NO_DRAG = "input, textarea, select, [contenteditable='true'], [role='slider'], [data-drawer-no-drag]"

defineOptions({ inheritAttrs: false })
const { side = 'right', ariaLabel, dismissable = true, backdropClassName, labels } = defineProps<{
  side?: 'left' | 'right'
  ariaLabel?: string
  /**
   * Close when the backdrop is clicked, Escape is pressed, or the panel is swiped toward its edge.
   * Default true. Mark content that must keep its own horizontal gestures with `data-drawer-no-drag`.
   */
  dismissable?: boolean
  /** Class for the backdrop. */
  backdropClassName?: string
  labels?: Partial<DrawerMessages>
}>()
// `label` and `backdrop-class` were this port's earlier names for `ariaLabel` and `backdropClassName`;
// they still work as plain attributes.
const attrs = useAttrs()
const dialogLabel = computed(() => ariaLabel ?? (attrs.label as string | undefined))
const backdropClasses = computed(() => backdropClassName ?? (attrs['backdrop-class'] as string | undefined) ?? (attrs.backdropClass as string | undefined))
const open = defineModel<boolean>('open', { default: false })
const t = computed(() => ({ ...drawerMessages, ...labels }))
const reduce = useReducedMotion()
const panel = useTemplateRef<unknown>('panel')
const dragControls = useDragControls()
// The panel portals to <body>, which the server cannot do.
const mounted = shallowRef(false)
onMounted(() => { mounted.value = true })

function close() { open.value = false }
// Focus moves into the panel on open, Tab stays inside it, and focus returns
// to the opener on close. One that is not dismissable lets Escape reach the
// layer below it.
useFocusTrap(() => open.value, () => elementOf(panel.value), () => ({ onEscape: dismissable ? close : undefined }))
useScrollLock(() => open.value)

const offscreen = computed(() => (side === 'right' ? '100%' : '-100%'))
// Positive means toward the edge the drawer leaves by.
const toward = computed(() => (side === 'right' ? 1 : -1))
const fade = { duration: 0.2, ease: easeOut } as const

// Only a finger or pen swipes the panel shut; a mouse drag over it selects
// text, as it should on a desktop.
function startSwipe(event: PointerEvent) {
  if (!dismissable || event.pointerType === 'mouse') return
  if ((event.target as Element).closest(NO_DRAG)) return
  dragControls.start(event)
}

function endSwipe(_: unknown, info: PanInfo) {
  const distance = info.offset.x * toward.value
  const speed = info.velocity.x * toward.value
  const width = elementOf(panel.value)?.offsetWidth ?? 320
  // A quick flick is enough; a slow drag has to go a third of the way.
  if (speed > FLING || distance > width * DISMISS_SHARE) close()
}
</script>

<template>
  <Teleport v-if="mounted" to="body">
    <!-- Two fixed siblings, no wrapper: the backdrop spans the viewport edges but
         paints the scrim, and the panel is inset off one side and paints its own
         surface. Both hang off `PresenceGate`, so interaction releases in the same
         commit that starts the exit. -->
    <AnimatePresence>
      <PresenceGate v-if="open" key="backdrop" v-slot="{ gate }">
        <!-- The scrim clears faster than it settles, like the panel. -->
        <motion.button type="button" class="be-drawer-backdrop" :class="backdropClasses" :aria-label="t.close" tabindex="-1"
          :initial="{ opacity: 0 }" :animate="{ opacity: 1 }" :exit="{ opacity: 0, transition: { duration: 0.2, ease: easeOut } }" :transition="{ duration: 0.25, ease: easeOut }"
          :inert="gate.inert" :style="gate.style" @click="dismissable && close()" />
      </PresenceGate>
      <PresenceGate v-if="open" key="panel" v-slot="{ gate }">
        <!-- Swipe toward the edge to close. Toward the page it meets friction
             instead of a wall, and a short swipe springs back. -->
        <motion.div ref="panel" class="be-drawer" :class="[side === 'right' ? 'be-drawer-right' : 'be-drawer-left', $attrs.class]" tabindex="-1" role="dialog" aria-modal="true" :aria-label="dialogLabel"
          :initial="reduce ? { opacity: 0 } : { x: offscreen }" :animate="reduce ? { opacity: 1 } : { x: 0 }"
          :exit="reduce ? { opacity: 0, transition: { duration: 0.15, ease: easeOut } } : { x: offscreen, transition: SLIDE_OUT }"
          :transition="reduce ? fade : SLIDE_IN"
          drag="x" :drag-controls="dragControls" :drag-listener="false" :drag-constraints="{ left: 0, right: 0 }"
          :drag-elastic="side === 'right' ? { left: 0.04, right: 1 } : { left: 1, right: 0.04 }" :drag-momentum="false"
          @pointerdown="startSwipe" @drag-end="endSwipe"
          :inert="gate.inert" :style="gate.style">
          <slot :close="close" />
        </motion.div>
      </PresenceGate>
    </AnimatePresence>
  </Teleport>
</template>

<style scoped>
.be-drawer-backdrop { position: fixed; inset: 0; z-index: 50; width: 100%; height: 100%; padding: 0; border: 0; cursor: default; background: rgb(0 0 0 / .4); -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); }
/* Vertical scrolling stays native; only a sideways swipe drags. */
.be-drawer { position: fixed; top: 0; bottom: 0; z-index: 50; box-sizing: border-box; display: flex; flex-direction: column; width: 20rem; max-width: 85vw; background: var(--beui-background); color: var(--beui-foreground); box-shadow: 0 8px 24px -8px rgb(0 0 0 / .16); outline: none; touch-action: pan-y; }
/* Only the corners facing the page are rounded; the edge against the viewport stays square. */
.be-drawer-right { right: 0; border-left: 1px solid var(--beui-border); border-radius: 1rem 0 0 1rem; }
.be-drawer-left { left: 0; border-right: 1px solid var(--beui-border); border-radius: 0 1rem 1rem 0; }
</style>
