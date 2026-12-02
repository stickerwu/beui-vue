<script setup lang="ts">
import { AnimatePresence } from 'motion-v'
import { computed, onBeforeUnmount, onMounted, provide, shallowRef, toRaw, useSlots, type VNodeChild, watch } from 'vue'
import { useReducedMotion } from './core/reduced-motion'
import ToastIsland from './core/ToastIsland.vue'
import { ToastContent, type ToastContext, type ToastLabels, toastContextKey } from './core/toast-island'
import { type AnimatedToast, animatedToastStackMessages, holdToast, type ToastClassNames, type ToastPosition, type ToastStatus } from './core/toasts'

import { errorSound } from './sounds/error'
import { notifySound } from './sounds/notify'
import { popSound } from './sounds/pop'
import { successSound } from './sounds/success'
import { useSound } from './sounds/use-sound'

defineOptions({ inheritAttrs: false })

/** Which status wins when one update brings several: an error is never drowned out. */
const SOUND_RANK: Record<ToastStatus, number> = { loading: 0, neutral: 1, info: 1, success: 2, error: 3 }

const props = withDefaults(defineProps<{
  /** Toasts to show, oldest first. Usually the `toasts` from `useAnimatedToastStack`. */
  toasts: readonly AnimatedToast[]
  /** Called with the toast id on close or swipe. Swipe and close work only when set. */
  onDismiss?: (id: string) => void
  /** Screen corner or edge the stack anchors to. Default: "bottom-right" */
  position?: ToastPosition
  /** How the stack is positioned. Overrides `fixed` when set. */
  placement?: 'static' | 'fixed' | 'absolute'
  /** Shorthand for `placement="fixed"`. Default: false */
  fixed?: boolean
  /** Render into a portal. Defaults to true when the placement is fixed. */
  portal?: boolean
  /** Element (or selector) to portal into. Defaults to `document.body`. */
  portalRoot?: string | Element | null
  /** How many toasts the open island lists. Default 4. */
  maxVisible?: number
  /** Classes merged onto the root element. */
  className?: string
  /** Classes for each inner part, keyed by slot. */
  classNames?: ToastClassNames
  /** Icons per status, used in place of the built-in ones. */
  icons?: Partial<Record<ToastStatus, VNodeChild>>
  /** Override any built-in string. */
  labels?: Partial<typeof animatedToastStackMessages>
  /**
   * Play a sound for each status: rising mallet notes for success, falling
   * wooden knocks for an error, a bell for info and neutral, and a soft pop
   * when a loading toast appears. A loading toast that turns into success or
   * an error plays that result. One sound per update, error first. Off by
   * default; a `SoundProvider` can mute it app-wide. Default: false
   */
  sound?: boolean
  /**
   * Called when the island opens (hover, focus or a tap). Pass the hook's
   * `pause` (`@pause="pause"`) so toasts don't run out while someone is reading them.
   */
  onPause?: () => void
  /** Called when it closes again. Pass the hook's `resume` (`@resume="resume"`). */
  onResume?: () => void
}>(), {
  position: 'bottom-right',
  placement: undefined,
  fixed: false,
  portal: undefined,
  portalRoot: undefined,
  maxVisible: 4,
  labels: undefined,
})

defineSlots<{
  /** Replace a toast's whole body (the React `renderToast`). */
  toast?(props: { toast: AnimatedToast }): unknown
  /** Alias of `toast`, named after the React `renderToast` prop. */
  renderToast?(props: { toast: AnimatedToast }): unknown
  /** Replace the status glyph inside the built-in layout. */
  icon?(props: { toast: AnimatedToast; status: ToastStatus }): unknown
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
  const more = given?.more ?? animatedToastStackMessages.more
  return {
    dismiss: given?.dismiss ?? animatedToastStackMessages.dismiss,
    // `list` named the old list; it still names the island when `region` is not set.
    region: given?.region ?? given?.list ?? animatedToastStackMessages.region,
    more: count => more.replace('{count}', String(count)),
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

// Each island releases exactly the holds it acquired. Take holds on new
// objects first so an update to a held notification never restarts its timer.
const releases = new Map<AnimatedToast, () => void>()
let islandOpen = false
function syncHolds() {
  const visible = new Set(islandOpen ? props.toasts.map(toast => toRaw(toast)) : [])
  for (const toast of visible) {
    if (releases.has(toast)) continue
    const release = holdToast(toast, () => props.toasts)
    if (release) releases.set(toast, release)
  }
  for (const [toast, release] of releases) {
    if (visible.has(toast)) continue
    release()
    releases.delete(toast)
  }
}
function pause() {
  islandOpen = true
  syncHolds()
  props.onPause?.()
}
function resume() {
  islandOpen = false
  syncHolds()
  props.onResume?.()
}
watch(() => props.toasts.slice(), syncHolds, { flush: 'post' })
onBeforeUnmount(() => { islandOpen = false; syncHolds() })

const context: ToastContext = {
  get dismiss() { return props.onDismiss },
  get classNames() { return props.classNames },
  get icons() { return props.icons },
  get labels() { return labels.value },
  get reduce() { return reduce.value },
  get renderToast() { return renderToast.value },
  get renderIcon() { return renderIcon.value },
  get onPause() { return pause },
  get onResume() { return resume },
}
provide(toastContextKey, context)

const location = computed(() => props.placement ?? (props.fixed ? 'fixed' : 'static'))
const usePortal = computed(() => props.portal ?? location.value === 'fixed')
const visible = computed(() => props.toasts.slice(-props.maxVisible))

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
      :data-position="position"
      :data-placement="location">
      <!-- One island cannot announce each toast, so a hidden live region does:
           every new toast, and every change to one, is read out politely. -->
      <div class="be-toasts-sr" aria-live="polite" aria-atomic="false">
        <p v-for="toast in toasts" :key="toast.id">
          <ToastContent :value="toast.title" /><template v-if="toast.description">. <ToastContent :value="toast.description" /></template>
        </p>
      </div>
      <AnimatePresence>
        <ToastIsland v-if="visible.length > 0" key="island" :toasts="visible" :position="position" />
      </AnimatePresence>
    </div>
  </Teleport>
</template>

<style scoped>
.be-toasts { box-sizing: border-box; display: flex; pointer-events: none; }
/* Above dialogs and menus (z-index 100), so a toast fired from one shows;
   below tooltips and popovers (9999). */
.be-toasts[data-placement=fixed] { position: fixed; z-index: 200; }
.be-toasts[data-placement=absolute] { position: absolute; z-index: 20; }
/* The offsets only apply once the stack leaves the flow; a static stack sits
   wherever its parent put it. The layer is as wide as the card, and the
   island sits in it toward its own edge. */
.be-toasts:not([data-placement=static]) { width: 22rem; max-width: calc(100vw - 2rem); }
.be-toasts:not([data-placement=static])[data-position^=top] { top: max(1rem, env(safe-area-inset-top)); }
.be-toasts:not([data-placement=static])[data-position^=bottom] { bottom: max(1.5rem, env(safe-area-inset-bottom)); }
.be-toasts:not([data-placement=static])[data-position$=left] { left: max(1rem, env(safe-area-inset-left)); justify-content: flex-start; }
.be-toasts:not([data-placement=static])[data-position$=center] { left: 50%; translate: -50% 0; justify-content: center; }
.be-toasts:not([data-placement=static])[data-position$=right] { right: max(1rem, env(safe-area-inset-right)); justify-content: flex-end; }
.be-toasts-sr { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border-width: 0; }
.be-toasts-sr p { margin: 0; }
</style>
