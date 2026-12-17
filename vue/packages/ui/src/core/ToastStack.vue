<script setup lang="ts">
import { AnimatePresence, LayoutGroup } from 'motion-v'
import { computed, onBeforeUnmount, onBeforeUpdate, onMounted, onUpdated, provide, shallowRef, useTemplateRef, watch } from 'vue'
import ToastRow from './ToastRow.vue'
import { anchorsOf, BACK_LAYERS, COLLAPSE_DELAY, injectToastContext, popAnchor, type ToastExitState, toastExitKey, toastPinKey } from './toast-island'
import type { AnimatedToast, ToastPosition, ToastSwipeDirection } from './toasts'

// The toasts, tucked behind the newest one. Hovering, focusing or tapping the
// stack fans them out into an open list and holds every countdown.
const props = defineProps<{
  /** The toasts it shows, oldest first; the newest is the one in front. */
  toasts: readonly AnimatedToast[]
  position: ToastPosition
  /** Show the open list all the time. */
  expand: boolean
  /** Space between toasts in the open list, in px. */
  gap: number
  /** Keys that move focus to the stack, as `KeyboardEvent` flags and codes. */
  hotkey: readonly string[]
  swipeDirections?: readonly ToastSwipeDirection[]
}>()

const ctx = injectToastContext()
const section = useTemplateRef<HTMLElement>('section')
const list = useTemplateRef<HTMLElement>('list')

const fromBottom = computed(() => props.position.startsWith('bottom'))
const edge = computed<1 | -1>(() => (fromBottom.value ? 1 : -1))
const anchors = computed(() => anchorsOf(props.position))
const newest = computed(() => props.toasts[props.toasts.length - 1])
const hasToasts = computed(() => props.toasts.length > 0)
const directions = computed<readonly ToastSwipeDirection[]>(() => props.swipeDirections ?? ['left', 'right', fromBottom.value ? 'bottom' : 'top'])

// Someone is reading while the stack is hovered or focused, or after a tap on
// a touch screen: it fans out into a list and every countdown holds.
const hovered = shallowRef(false)
const focused = shallowRef(false)
const tapped = shallowRef(false)
const reading = computed(() => (hovered.value || focused.value || tapped.value) && hasToasts.value)
const open = computed(() => (props.expand || reading.value) && hasToasts.value)
let collapseTimer: number | undefined

watch(reading, value => ctx.onReadingChange(value), { flush: 'sync' })

// With nothing left to read, the stack closes, so the next toast arrives into a
// closed stack and its countdown runs. Focus is let go too: left on the empty
// stack it would hold the next toast's countdown before anyone has read it.
watch(hasToasts, (value) => {
  if (value) return
  hovered.value = false
  tapped.value = false
  focused.value = false
  const active = document.activeElement
  if (active instanceof HTMLElement && section.value?.contains(active)) active.blur()
})

const HOTKEY_NAMES: Record<string, string> = { altKey: 'Alt', ctrlKey: 'Control', metaKey: 'Meta', shiftKey: 'Shift' }
const keyshortcut = (hotkey: readonly string[]) =>
  hotkey.map(key => HOTKEY_NAMES[key] ?? key.replace(/^Key|^Digit/, '')).join('+')

// The hotkey moves focus to the stack, which opens it.
const hotkeyId = computed(() => props.hotkey.join('+'))
onMounted(() => {
  watch(hotkeyId, (id, _, cleanup) => {
    const keys = id ? id.split('+') : []
    if (keys.length === 0) return
    const onKey = (event: KeyboardEvent) => {
      const pressed = keys.every(key => (key in event && Boolean(event[key as keyof KeyboardEvent])) || event.code === key)
      if (pressed && section.value?.tabIndex === 0) section.value.focus()
    }
    document.addEventListener('keydown', onKey)
    cleanup(() => document.removeEventListener('keydown', onKey))
  }, { immediate: true })
})

// A tap anywhere else closes what a tap opened.
watch(tapped, (value, _, cleanup) => {
  if (!value) return
  const onDown = (event: PointerEvent) => {
    if (!section.value?.contains(event.target as Node)) tapped.value = false
  }
  document.addEventListener('pointerdown', onDown)
  cleanup(() => document.removeEventListener('pointerdown', onDown))
})

// Ids on screen in the last commit: a newest toast that was already among them
// comes forward from the back, a new one rises in from the edge. Not reactive:
// it is read while rendering and written after.
let known = new Set<string>()
const syncKnown = () => { known = new Set(props.toasts.map(toast => toast.id)) }
onMounted(syncKnown)
onUpdated(syncKnown)

// What a leaving row reads to tell stepping back from being dismissed.
const exitState: ToastExitState = { ids: new Set(props.toasts.map(toast => toast.id)) }
provide(toastExitKey, exitState)

// Leaving rows are pinned to the corner the stack grows from.
const pop = popAnchor(() => ({ x: anchors.value.anchorX, y: anchors.value.anchorY }))
provide(toastPinKey, pop.pin)
onBeforeUpdate(() => {
  exitState.ids = new Set(props.toasts.map(toast => toast.id))
  pop.measure(list.value)
})

// Newest first in the DOM; the flex direction puts it at the anchored edge.
const shown = computed(() => (open.value ? [...props.toasts].reverse() : newest.value ? [newest.value] : []))
// Your own content has a shape the back layers can't match, so it stands alone.
const custom = computed(() => Boolean(ctx.renderToast) || newest.value?.jsx !== undefined)
const backLayers = computed(() => (open.value || custom.value ? 0 : Math.min(props.toasts.length - 1, BACK_LAYERS)))
const order = computed(() => `${shown.value.map(toast => toast.id).join(' ')}|${open.value}`)

function onOver(event: PointerEvent) {
  if (event.pointerType === 'touch') return
  window.clearTimeout(collapseTimer)
  hovered.value = true
}
function onOut(event: PointerEvent) {
  if (event.pointerType === 'touch') return
  window.clearTimeout(collapseTimer)
  collapseTimer = window.setTimeout(() => { hovered.value = false }, COLLAPSE_DELAY)
}

// Whether the focus inside came from the keyboard, read when it arrives.
let keyboardFocus = false
// Set by a press on a button in the stack until the press ends.
let pressedButton = false
function onFocusIn(event: FocusEvent) {
  const target = event.target instanceof Element ? event.target : null
  keyboardFocus = Boolean(target?.matches(':focus-visible'))
  // WebKit does not focus a button it presses: the focus lands on the stack
  // instead. That press belongs to the button, so it does not hold the stack open.
  if (pressedButton && !keyboardFocus && target === section.value) return
  focused.value = true
}
function onFocusOut(event: FocusEvent) {
  if (!section.value?.contains(event.relatedTarget as Node | null)) focused.value = false
}
// Focus that sits in a toast as it leaves (its close button was just pressed)
// goes nowhere when the row is removed, and the stack would stay open with
// every countdown held. A keyboard user's focus moves to the stack, which keeps
// the list open without losing their place; after a pointer press it is let go.
watch(() => props.toasts.map(toast => toast.id).join(' '), () => {
  const element = section.value
  const active = document.activeElement
  if (!element || !(active instanceof HTMLElement) || active === element || !element.contains(active)) return
  const id = active.closest<HTMLElement>('[data-toast-id]')?.dataset.toastId
  if (!id || props.toasts.some(toast => toast.id === id)) return
  // An empty stack has nothing to keep open, so there the focus is let go too.
  if (keyboardFocus && props.toasts.length > 0) element.focus({ preventScroll: true })
  else active.blur()
})
function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape') return
  hovered.value = false
  tapped.value = false
  ;(document.activeElement as HTMLElement | null)?.blur()
}

// A tap is a touch or pen press that starts and ends on the stack. A tap on a
// toast's own button (close, action) is that button's.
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

onBeforeUnmount(() => window.clearTimeout(collapseTimer))
</script>

<template>
  <!-- Only the toasts take pointer events. Listen on the persistent section:
       a dismissed row can disappear before it sends a bubbling pointerout. -->
  <section
    ref="section"
    class="be-stack"
    :data-position="position"
    :aria-label="hasToasts ? ctx.labels.region : undefined"
    :aria-keyshortcuts="hasToasts && hotkey.length > 0 ? keyshortcut(hotkey) : undefined"
    :tabindex="hasToasts ? 0 : -1"
    @pointerdown="onPointerDown"
    @pointerup="onPointerUp"
    @pointercancel="onPointerCancel"
    @pointerenter="onOver"
    @pointerleave="onOut"
    @focusin="onFocusIn"
    @focusout="onFocusOut"
    @keydown="onKeydown">
    <ol ref="list" class="be-stack-list" :data-flow="fromBottom ? 'up' : 'down'" :style="{ gap: `${gap}px` }">
      <LayoutGroup>
        <AnimatePresence :initial="false" mode="popLayout" :anchor-x="anchors.anchorX">
          <ToastRow
            v-for="(toast, depth) in shown"
            :key="toast.id"
            data-toast-pop="corner"
            :toast="toast"
            :depth="depth"
            :fresh="!known.has(toast.id)"
            :back-layers="depth === 0 ? backLayers : 0"
            :edge="edge"
            :directions="directions"
            :order="order"
            @vue:unmounted="pop.pin" />
        </AnimatePresence>
      </LayoutGroup>
    </ol>
  </section>
</template>

<style scoped>
.be-stack {
  pointer-events: none; position: relative; display: flex; width: 100%; flex-direction: column;
  border-radius: 22px; outline: none;
}
.be-stack:focus-visible { outline: 2px solid color-mix(in oklab, var(--beui-foreground) 20%, transparent); outline-offset: 4px; }
.be-stack[data-position$=left], .be-stack-list[data-position$=left] { align-items: flex-start; }
.be-stack[data-position$=center] { align-items: center; }
.be-stack[data-position$=right] { align-items: flex-end; }
.be-stack-list { position: relative; display: flex; width: 100%; flex-direction: column; margin: 0; padding: 0; list-style: none; align-items: inherit; }
.be-stack-list[data-flow=up] { flex-direction: column-reverse; }
</style>
