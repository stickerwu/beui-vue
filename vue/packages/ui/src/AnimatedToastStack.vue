<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, provide, shallowRef, toRaw, useSlots, type VNodeChild, watch } from 'vue'
import { useReducedMotion } from './core/reduced-motion'
import ToastStack from './core/ToastStack.vue'
import { type ToastContext, type ToastLabels, toastContextKey, ToastNode } from './core/toast-island'
import { useToastTimers } from './core/toast-timers'
import type { AnimatedToastStackProps } from './core/toast-props'
import {
  type AnimatedToast, animatedToastStackMessages, holdToast, type ToastOffset, type ToastStatus,
} from './core/toasts'

import { errorSound } from './sounds/error'
import { notifySound } from './sounds/notify'
import { popSound } from './sounds/pop'
import { successSound } from './sounds/success'
import { useSound } from './sounds/use-sound'

defineOptions({ inheritAttrs: false })

/** Which status wins when one update brings several: an error is never drowned out. */
const SOUND_RANK: Record<ToastStatus, number> = { loading: 0, neutral: 1, info: 1, warning: 1, success: 2, error: 3 }

const props = withDefaults(defineProps<AnimatedToastStackProps>(), {
  onDismiss: undefined,
  duration: 4000,
  position: 'bottom-right',
  placement: undefined,
  fixed: false,
  portal: undefined,
  portalRoot: undefined,
  offset: 24,
  mobileOffset: 16,
  maxVisible: 4,
  expand: false,
  gap: 8,
  closeButton: false,
  richColors: false,
  swipeDirections: undefined,
  hotkey: () => ['altKey', 'KeyT'],
  labels: undefined,
  sound: false,
})

defineSlots<{
  /** Replace a toast's whole body (the React `renderToast`). */
  toast?(props: { toast: AnimatedToast }): unknown
  /** Alias of `toast`, named after the React `renderToast` prop. */
  renderToast?(props: { toast: AnimatedToast }): unknown
  /** Replace the status glyph inside the built-in layout. */
  icon?(props: { toast: AnimatedToast, status: ToastStatus }): unknown
}>()

const slots = useSlots()
const reduce = useReducedMotion()
const playSuccess = useSound(successSound, { enabled: () => props.sound === true })
const playError = useSound(errorSound, { enabled: () => props.sound === true })
const playNotify = useSound(notifySound, { enabled: () => props.sound === true })
const playLoading = useSound(popSound, { enabled: () => props.sound === true, volume: 0.6 })
// Toasts present on the first render are already on screen, so only toasts
// that arrive later, or change status later, make a sound: the most important
// one per update, so a batch never plays a chord of sounds.
let seen: Map<string, ToastStatus> | null = null
watch(() => props.toasts, (toasts) => {
  const next = new Map(toasts.map(toast => [toast.id, toast.status ?? 'neutral'] as const))
  const previous = seen
  seen = next
  if (!previous) return
  let loudest = -1
  for (const [id, status] of next) {
    const before = previous.get(id)
    if (before === status) continue
    // A status change only sounds once it settles on a result.
    if (before !== undefined && status === 'loading') continue
    loudest = Math.max(loudest, SOUND_RANK[status])
  }
  if (loudest === SOUND_RANK.error) playError()
  else if (loudest === SOUND_RANK.success) playSuccess()
  else if (loudest === SOUND_RANK.info) playNotify()
  else if (loudest === SOUND_RANK.loading) playLoading()
}, { immediate: true })

const labels = computed<ToastLabels>(() => {
  const given = props.labels
  return {
    dismiss: given?.dismiss ?? animatedToastStackMessages.dismiss,
    // `list` named the old list; it still names the stack when `region` is not set.
    region: given?.region ?? given?.list ?? animatedToastStackMessages.region,
  }
})

const renderToast = computed(() => {
  const slot = slots.toast ?? slots.renderToast
  return slot ? (toast: AnimatedToast) => slot({ toast }) as VNodeChild : undefined
})
const renderIcon = computed(() => {
  const slot = slots.icon
  return slot ? (toast: AnimatedToast, status: ToastStatus) => slot({ toast, status }) as VNodeChild : undefined
})

// Countdowns hold while someone reads the stack and while the tab is hidden.
// A toast from `useAnimatedToastStack` runs its own countdown there, so the
// stack holds those through the hook instead (below).
const reading = shallowRef(false)
useToastTimers(() => props.toasts, {
  duration: () => props.duration,
  paused: () => reading.value,
  enabled: () => Boolean(props.onDismiss),
  onExpire: (toast) => {
    toast.onAutoClose?.(toast)
    props.onDismiss?.(toast.id)
  },
})

// Each stack releases exactly the holds it acquired. Take holds on new objects
// first so an update to a held notification never restarts its timer.
const releases = new Map<AnimatedToast, () => void>()
function syncHolds() {
  const held = new Set(reading.value ? props.toasts.map(toast => toRaw(toast)) : [])
  for (const toast of held) {
    if (releases.has(toast)) continue
    const release = holdToast(toast, () => props.toasts)
    if (release) releases.set(toast, release)
  }
  for (const [toast, release] of releases) {
    if (held.has(toast)) continue
    release()
    releases.delete(toast)
  }
}
function onReadingChange(value: boolean) {
  if (reading.value === value) return
  reading.value = value
  syncHolds()
  if (value) props.onPause?.()
  else props.onResume?.()
}
watch(() => props.toasts.slice(), syncHolds, { flush: 'post' })
onBeforeUnmount(() => {
  if (reading.value) props.onResume?.()
  reading.value = false
  syncHolds()
})

function close(toast: AnimatedToast) {
  toast.onDismiss?.(toast)
  props.onDismiss?.(toast.id)
}

const context: ToastContext = {
  get dismiss() { return props.onDismiss },
  close,
  get classNames() { return props.classNames },
  get icons() { return props.icons },
  get labels() { return labels.value },
  get reduce() { return reduce.value },
  get closeButton() { return props.closeButton },
  get richColors() { return props.richColors },
  get renderToast() { return renderToast.value },
  get renderIcon() { return renderIcon.value },
  onReadingChange,
}
provide(toastContextKey, context)

const location = computed(() => props.placement ?? (props.fixed ? 'fixed' : 'static'))
const usePortal = computed(() => props.portal ?? location.value === 'fixed')
const visible = computed(() => props.toasts.slice(-Math.max(1, props.maxVisible)))

const SIDES = ['top', 'right', 'bottom', 'left'] as const
const px = (value: number | string) => (typeof value === 'number' ? `${value}px` : value)
function offsetVars(offset: ToastOffset, mobile: ToastOffset) {
  const vars: Record<string, string> = {}
  const read = (value: ToastOffset, side: (typeof SIDES)[number], fallback: number) =>
    typeof value === 'object' ? px(value[side] ?? fallback) : px(value)
  for (const side of SIDES) {
    vars[`--be-toast-${side}`] = read(props.offset, side, 24)
    vars[`--be-toast-m-${side}`] = read(props.mobileOffset, side, 16)
  }
  return vars
}
const layerStyle = computed(() => (location.value === 'static' ? undefined : offsetVars(props.offset, props.mobileOffset)))

/**
 * The React original resolves its portal target in an effect, so a portalled
 * stack renders nothing on the server and nothing until the DOM exists. Same
 * rule here: `null` means "not resolved yet", which suppresses the output.
 */
const portalTarget = shallowRef<Element | null>(null)

function resolvePortalTarget() {
  if (typeof document === 'undefined') return
  if (!usePortal.value) {
    portalTarget.value = null
    return
  }
  const root = props.portalRoot
  portalTarget.value = typeof root === 'string'
    ? document.querySelector(root) ?? document.body
    : root ?? document.body
}

onMounted(resolvePortalTarget)
watch([() => props.portalRoot, usePortal], resolvePortalTarget)
onBeforeUnmount(() => { portalTarget.value = null })
</script>

<template>
  <Teleport v-if="!usePortal || portalTarget" :to="portalTarget ?? 'body'" :disabled="!usePortal">
    <div
      v-bind="$attrs"
      class="be-toasts"
      :class="[classNames?.root, className]"
      :style="layerStyle"
      :data-position="position"
      :data-placement="location">
      <!-- The stack shows one toast at a time, so a hidden live region reads out
           every new toast, and every change to one, politely. -->
      <div class="be-toasts-sr" aria-live="polite" aria-atomic="false">
        <p v-for="toast in toasts" :key="toast.id">
          <ToastNode :value="toast.title" /><template v-if="toast.description">. <ToastNode :value="toast.description" /></template>
        </p>
      </div>
      <ToastStack
        :toasts="visible"
        :position="position"
        :expand="expand"
        :gap="gap"
        :hotkey="hotkey"
        :swipe-directions="swipeDirections" />
    </div>
  </Teleport>
</template>

<style scoped>
/* A constant width, the widest a toast gets: the stack never resizes or
   re-centres under a toast, so one that is leaving, measured from the stack's
   edge, stays exactly where it was drawn. */
.be-toasts {
  --be-toast-success: oklch(59.6% 0.145 163.225);
  --be-toast-warning: oklch(66.6% 0.179 58.318);
  box-sizing: border-box; display: flex; flex-direction: column; pointer-events: none;
  width: min(22.5rem, calc(100vw - 2rem));
}
:global(.dark) .be-toasts { --be-toast-success: oklch(76.5% 0.177 163.223); --be-toast-warning: oklch(82.8% 0.189 84.429); }
.be-toasts[data-position$=left] { align-items: flex-start; }
.be-toasts[data-position$=center] { align-items: center; }
.be-toasts[data-position$=right] { align-items: flex-end; }
/* Above dialogs and menus (z-index 100), so a toast fired from one shows;
   below tooltips and popovers (9999). */
.be-toasts[data-placement=fixed] { position: fixed; z-index: 200; }
.be-toasts[data-placement=absolute] { position: absolute; z-index: 20; }
/* The offsets only apply once the stack leaves the flow; a static stack sits
   wherever its parent put it. */
.be-toasts:not([data-placement=static])[data-position^=top] { top: max(var(--be-toast-m-top), env(safe-area-inset-top)); }
.be-toasts:not([data-placement=static])[data-position^=bottom] { bottom: max(var(--be-toast-m-bottom), env(safe-area-inset-bottom)); }
.be-toasts:not([data-placement=static])[data-position$=left] { left: max(var(--be-toast-m-left), env(safe-area-inset-left)); }
.be-toasts:not([data-placement=static])[data-position$=right] { right: max(var(--be-toast-m-right), env(safe-area-inset-right)); }
.be-toasts:not([data-placement=static])[data-position$=center] { left: 50%; translate: -50% 0; }
@media (min-width: 640px) {
  .be-toasts:not([data-placement=static])[data-position^=top] { top: max(var(--be-toast-top), env(safe-area-inset-top)); }
  .be-toasts:not([data-placement=static])[data-position^=bottom] { bottom: max(var(--be-toast-bottom), env(safe-area-inset-bottom)); }
  .be-toasts:not([data-placement=static])[data-position$=left] { left: max(var(--be-toast-left), env(safe-area-inset-left)); }
  .be-toasts:not([data-placement=static])[data-position$=right] { right: max(var(--be-toast-right), env(safe-area-inset-right)); }
}
.be-toasts-sr { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border-width: 0; }
.be-toasts-sr p { margin: 0; }
</style>
