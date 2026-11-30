<script setup lang="ts">
import { AnimatePresence, LayoutGroup, motion, type PanInfo } from 'motion-v'
import { computed, nextTick, onBeforeUnmount, onBeforeUpdate, onMounted, provide, shallowRef, useTemplateRef, watch } from 'vue'
import ToastItem from './ToastItem.vue'
import ToastRow from './ToastRow.vue'
import {
  anchorsOf, COLLAPSE_DELAY, CONTENT_IN, CONTENT_OUT, DOT, FADE, FOLD, injectToastContext, ISLAND_SPRING,
  popAnchor, RADIUS, swiped, toastPinKey,
} from './toast-island'
import { easeOut } from './motion'
import type { AnimatedToast, ToastPosition } from './toasts'

// Every toast lives in this one island: a pill for a title, a card once a toast
// has details, and the full list while it is hovered, focused or tapped.
const props = defineProps<{
  /** The toasts it shows, oldest first; the newest is the one on top. */
  toasts: readonly AnimatedToast[]
  position: ToastPosition
}>()

const ctx = injectToastContext()
const reduce = computed(() => ctx.reduce)
const newest = computed(() => props.toasts[props.toasts.length - 1]!)
const others = computed(() => props.toasts.length - 1)
const fromBottom = computed(() => props.position.startsWith('bottom'))
const edge = computed(() => (fromBottom.value ? 1 : -1))
const compact = computed(() => !newest.value.description && !newest.value.action && !ctx.renderToast)
const canSwipe = computed(() => newest.value.dismissible !== false && Boolean(ctx.dismiss))
const anchors = computed(() => anchorsOf(props.position))

// The island opens into the full list while it is hovered or focused, or
// after a tap on a touch screen, and holds every countdown while open.
const hovered = shallowRef(false)
const focused = shallowRef(false)
const tapped = shallowRef(false)
const open = computed(() => hovered.value || focused.value || tapped.value)
let collapseTimer: number | undefined
// Set when a swipe throws away the last toast: the island leaves that way.
const flung = shallowRef<-1 | 0 | 1>(0)

const shell = useTemplateRef<{ $el: HTMLElement }>('shell')
const sizer = useTemplateRef<HTMLElement>('sizer')
const shellElement = () => shell.value?.$el ?? null

function report(value: boolean) {
  if (value) ctx.onPause?.()
  else ctx.onResume?.()
}
onMounted(() => report(open.value))
watch(open, report)

/* ---- size: the shell springs its real width and height to the content ---- */
// No scale, so text never stretches. Measured once before the first paint,
// then on every resize as content swaps.
const size = shallowRef<{ width: number; height: number } | null>(null)
let observer: ResizeObserver | undefined
function measure() {
  const element = sizer.value
  if (!element) return
  const next = { width: element.offsetWidth, height: element.offsetHeight }
  const current = size.value
  if (current?.width !== next.width || current.height !== next.height) size.value = next
}
onMounted(() => {
  measure()
  if (typeof ResizeObserver === 'undefined' || !sizer.value) return
  observer = new ResizeObserver(measure)
  observer.observe(sizer.value)
})

// Leaving content is pinned to the corner the island grows from.
const pop = popAnchor(() => ({ x: anchors.value.anchorX, y: anchors.value.anchorY }))
provide(toastPinKey, pop.pin)
onBeforeUpdate(() => pop.measure(sizer.value))

onBeforeUnmount(() => {
  observer?.disconnect()
  window.clearTimeout(collapseTimer)
  ctx.onResume?.()
})

/* ---- open and close ------------------------------------------------------ */
// A tap anywhere else closes what a tap opened.
watch(tapped, (value, _, cleanup) => {
  if (!value) return
  const onDown = (event: PointerEvent) => {
    if (!shellElement()?.contains(event.target as Node)) tapped.value = false
  }
  document.addEventListener('pointerdown', onDown)
  cleanup(() => document.removeEventListener('pointerdown', onDown))
})

function onEnter(event: PointerEvent) {
  if (event.pointerType === 'touch') return
  window.clearTimeout(collapseTimer)
  hovered.value = true
}
function onLeave(event: PointerEvent) {
  if (event.pointerType === 'touch') return
  window.clearTimeout(collapseTimer)
  collapseTimer = window.setTimeout(() => { hovered.value = false }, COLLAPSE_DELAY)
}
// Whether the focus inside came from the keyboard, read when it arrives.
let keyboardFocus = false
// Set by a press on a button in the island until the press ends.
let pressedButton = false
function onFocusIn(event: FocusEvent) {
  const target = event.target instanceof Element ? event.target : null
  keyboardFocus = Boolean(target?.matches(':focus-visible'))
  // WebKit does not focus a button it presses: the focus lands on the island
  // instead. That press belongs to the button (in Chromium and Firefox the
  // button takes the focus), so it does not hold the island open.
  if (pressedButton && !keyboardFocus && target === shellElement()) return
  focused.value = true
}
function onFocusOut(event: FocusEvent) {
  if (!shellElement()?.contains(event.relatedTarget as Node | null)) focused.value = false
}
// Focus that sits in a toast as it leaves (its close button was just pressed)
// goes nowhere when the row is removed: Chromium reports that blur, Firefox
// and WebKit do not, and upstream never acts on it, so the island stays open
// with every countdown held until it is focused and left again. Here the focus
// moves the moment its toast is dropped. A keyboard user's focus moves to the
// island, which keeps the list open without losing their place; after a
// pointer press it is let go, and the list stays open only while hovered.
watch(() => props.toasts.map(toast => toast.id).join(' '), () => {
  const shellEl = shellElement()
  const active = document.activeElement
  if (!shellEl || !(active instanceof HTMLElement) || active === shellEl || !shellEl.contains(active)) return
  const id = active.closest<HTMLElement>('[data-toast-id]')?.dataset.toastId
  if (!id || props.toasts.some(toast => toast.id === id)) return
  if (keyboardFocus) shellEl.focus({ preventScroll: true })
  else active.blur()
})
function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape') return
  hovered.value = false
  tapped.value = false
  ;(document.activeElement as HTMLElement | null)?.blur()
}

// A tap is a touch or pen press that starts and ends on the island. As with
// motion's `onTap` upstream, travel does not cancel it, so the lift that ends
// a swipe toggles the list too. A tap on a toast's own button (close, action)
// is that button's.
let tap: number | null = null
function onPointerDown(event: PointerEvent) {
  pressedButton = event.target instanceof Element && Boolean(event.target.closest('button'))
  tap = (event.pointerType === 'touch' || event.pointerType === 'pen') && event.isPrimary ? event.pointerId : null
}
function onPointerCancel() {
  tap = null
  pressedButton = false
}
function onPointerUp(event: PointerEvent) {
  pressedButton = false
  const start = tap
  tap = null
  if (start === null || start !== event.pointerId) return
  if (event.target instanceof Element && event.target.closest('button')) return
  tapped.value = !tapped.value
}

/* ---- swipe ---------------------------------------------------------------- */
async function onDragEnd(_event: PointerEvent, info: PanInfo) {
  if (!canSwipe.value || !swiped(info)) return
  const id = newest.value.id
  if (props.toasts.length === 1) {
    flung.value = info.offset.x < 0 ? -1 : 1
    // The island renders its fling first, so that is the exit it plays.
    await nextTick()
  }
  ctx.dismiss?.(id)
}

/* ---- motion ----------------------------------------------------------------- */
const rows = computed(() => {
  if (!open.value) return [newest.value]
  return fromBottom.value ? props.toasts : [...props.toasts].reverse()
})
const order = computed(() => rows.value.map(toast => toast.id).join(' '))

const initial = computed(() => (reduce.value
  ? { opacity: 0 }
  : { opacity: 0, width: DOT, height: DOT, y: 16 * edge.value, filter: 'blur(6px)' }))
const animate = computed(() => ({
  opacity: 1,
  x: 0,
  y: 0,
  filter: 'blur(0px)',
  ...(size.value ? { width: size.value.width, height: size.value.height } : {}),
}))
// Folds back into the dot, or flies off the way it was swiped.
const exit = computed(() => {
  if (reduce.value) return { opacity: 0, transition: FADE }
  if (flung.value) return { opacity: 0, x: flung.value * 160, filter: 'blur(4px)', transition: FOLD }
  return { opacity: 0, width: DOT, height: DOT, y: 10 * edge.value, filter: 'blur(6px)', transition: FOLD }
})
// Reduced motion resizes at once and only fades.
const transition = computed(() => (reduce.value
  ? { width: { duration: 0 }, height: { duration: 0 }, default: { duration: 0.15, ease: easeOut } }
  : { default: ISLAND_SPRING, opacity: { duration: 0.18, ease: easeOut }, filter: { duration: 0.24, ease: easeOut } }))

// What the island shows unfurls out of the edge and is sucked back into it.
const slotInitial = computed(() => (reduce.value
  ? { opacity: 0 }
  : { opacity: 0, scale: 0.97, y: fromBottom.value ? 4 : -4, filter: 'blur(4px)' }))
const slotAnimate = computed(() => (reduce.value ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }))
// Out fast and blur-free, before the resizing shell can clip it.
const slotExit = computed(() => (reduce.value
  ? { opacity: 0, transition: FADE }
  : { opacity: 0, scale: 0.97, transition: CONTENT_OUT }))
const slotTransition = computed(() => (reduce.value ? FADE : CONTENT_IN))
</script>

<template>
  <motion.section
    ref="shell"
    class="be-island"
    :class="ctx.classNames?.surface"
    :data-position="position"
    :aria-label="ctx.labels.region"
    tabindex="0"
    :initial="initial"
    :animate="animate"
    :exit="exit"
    :transition="transition"
    :drag="!open && canSwipe ? 'x' : false"
    :drag-constraints="{ left: 0, right: 0 }"
    :drag-elastic="0.2"
    :style="{ borderRadius: `${RADIUS}px` }"
    @drag-end="onDragEnd"
    @pointerdown="onPointerDown"
    @pointerup="onPointerUp"
    @pointercancel="onPointerCancel"
    @pointerenter="onEnter"
    @pointerleave="onLeave"
    @focusin="onFocusIn"
    @focusout="onFocusOut"
    @keydown="onKeydown">
    <!-- max-content keeps this at the natural size of what is shown; the shell
         springs its real width and height toward it. -->
    <div ref="sizer" class="be-island-sizer">
      <AnimatePresence mode="popLayout" :initial="false" :anchor-x="anchors.anchorX">
        <!-- The card and the open list are one stack: the newest toast's row
             stays mounted while the others fade in around it, so opening never
             redraws the text that is already on screen. -->
        <motion.div
          v-if="open || !compact"
          key="stack"
          data-toast-pop="corner"
          class="be-island-card"
          :style="{ transformOrigin: anchors.origin }"
          :initial="slotInitial"
          :animate="slotAnimate"
          :exit="slotExit"
          :transition="slotTransition"
          @vue:unmounted="pop.pin">
          <ol class="be-island-list">
            <LayoutGroup>
              <AnimatePresence :initial="false" mode="popLayout">
                <ToastRow
                  v-for="toast in rows"
                  :key="toast.id"
                  data-toast-pop="corner"
                  :toast="toast"
                  :others="open ? 0 : others"
                  :swipe="open"
                  :order="order"
                  @vue:unmounted="pop.pin" />
              </AnimatePresence>
            </LayoutGroup>
          </ol>
        </motion.div>
        <motion.div
          v-else
          :key="`${newest.id}-pill`"
          data-toast-pop="corner"
          :data-toast-id="newest.id"
          :style="{ transformOrigin: anchors.origin }"
          :initial="slotInitial"
          :animate="slotAnimate"
          :exit="slotExit"
          :transition="slotTransition"
          @vue:unmounted="pop.pin">
          <ToastItem :toast="newest" compact :others="others" />
        </motion.div>
      </AnimatePresence>
    </div>
  </motion.section>
</template>

<style scoped>
/* A ring, not a border: the shell's box stays exactly the content's size, so
   leaving content is pinned where it was drawn. */
.be-island {
  pointer-events: auto; position: relative; display: flex; overflow: hidden; touch-action: pan-y;
  background: var(--beui-card); color: var(--beui-foreground); outline: none;
  box-shadow: 0 0 0 1px var(--beui-border), 0 8px 24px -8px rgb(0 0 0 / .16);
}
.be-island:focus-visible { box-shadow: 0 0 0 2px var(--beui-ring), 0 8px 24px -8px rgb(0 0 0 / .16); }
/* Content pins to the corner the island grows from: it holds still while the
   shell opens around it, and the outgoing and incoming content share that
   corner, so neither jumps when the other changes the size. */
.be-island[data-position^=top] { align-items: flex-start; }
.be-island[data-position^=bottom] { align-items: flex-end; }
.be-island[data-position$=left] { justify-content: flex-start; }
.be-island[data-position$=center] { justify-content: center; }
.be-island[data-position$=right] { justify-content: flex-end; }
.be-island-sizer { width: max-content; flex-shrink: 0; }
/* The card and the open list share one width, so swapping between them only
   moves the height. */
.be-island-card { width: 22rem; max-width: calc(100vw - 2rem); }
.be-island-list { position: relative; margin: 0; padding: 0; list-style: none; }
.be-island-list > :not(:last-child) { border-bottom: 1px solid var(--beui-border); }
</style>
