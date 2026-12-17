import { getCurrentInstance, onBeforeUnmount, onMounted, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { FOCUSABLE_SELECTOR, cycleTab, elementOf, focusFirstIn } from './focusable'
import { acceptsModalInput, inLayerAbove, openLayer, ownsEscape, trapAbove, type Layer } from './layers'

export interface FocusTrapOptions {
  /** Called on Escape while this is the innermost open layer. Leave it out to let Escape reach the layer below. */
  onEscape?: () => void
}

/**
 * Safari (macOS and iOS) does not focus a button, link or checkbox when it is
 * clicked or tapped, so at the moment an overlay opens `document.activeElement`
 * is `<body>` and there is nothing to hand focus back to. The last pointer press
 * target stands in for it. Every press records its nearest focusable ancestor
 * (or null), so a press on plain content never revives an older opener.
 */
let pressed: HTMLElement | null = null
// Reference-counted: the listener exists only while a trap is mounted, and the
// remembered press goes with it so a closed page holds no element alive.
let users = 0
function onPointerDown(event: PointerEvent) {
  pressed = event.target instanceof Element ? event.target.closest<HTMLElement>(FOCUSABLE_SELECTOR) : null
}
function trackPresses() {
  if (users++ === 0) document.addEventListener('pointerdown', onPointerDown, true)
  return () => {
    if (--users > 0) return
    document.removeEventListener('pointerdown', onPointerDown, true)
    pressed = null
  }
}

/** The element that should get focus back when an overlay closes. */
export function focusOpener(): HTMLElement | null {
  const active = document.activeElement
  const opener = pressed?.isConnected ? pressed : null
  // Safari leaves focus on `<body>`, or on the nearest focusable ancestor of the pressed control
  // (a `tabindex="-1"` wrapper), neither of which is the opener.
  if (opener && (!(active instanceof HTMLElement) || active === document.body || (active !== opener && active.contains(opener)))) return opener
  return active instanceof HTMLElement && active !== document.body ? active : null
}

/**
 * Moves focus into `panel` when `open` turns true, keeps Tab cycling inside it,
 * pulls focus back if it lands outside, and returns focus to whatever held it
 * before opening once `open` turns false. Port of `useFocusTrap`.
 *
 * Layers opened on top (a menu teleported out of a drawer, a sheet opened from
 * it) keep focus and Escape until they close: see `core/layers.ts`.
 *
 * `panel` is a template ref (element or motion component) or a getter; the trap
 * starts once the panel element exists, so a panel that mounts with `open`
 * needs nothing extra. Pass `open` rather than presence: an exiting panel is
 * already inert through `PresenceGate`, so the trap releases with the same
 * render. Give the panel `tabindex="-1"` so it can take focus when it holds
 * nothing focusable. `options` may be a getter, read at each Escape.
 */
export function useFocusTrap(
  open: MaybeRefOrGetter<boolean>,
  panel: MaybeRefOrGetter<unknown>,
  options: MaybeRefOrGetter<FocusTrapOptions> = {},
) {
  // Which component owns the trap, so a layer opened by a descendant (a menu in
  // this panel) never ends up below the trap that contains it.
  const owner = getCurrentInstance()
  let untrack: (() => void) | undefined
  onMounted(() => { untrack = trackPresses() })
  onBeforeUnmount(() => { untrack?.(); untrack = undefined })
  watch(() => (toValue(open) ? elementOf(toValue(panel)) : null), (element, _, onCleanup) => {
    if (!element) return
    const onEscape = () => toValue(options).onEscape
    const layer: Layer = {
      contains: target => element.contains(target),
      traps: true,
      get escape() {
        return Boolean(onEscape())
      },
      owner,
    }
    const closeLayer = openLayer(layer)
    const returnFocus = focusOpener()
    // Keep a background trap registered, but don't move focus while a sibling
    // modal owns the keyboard. Recheck on each event so it can resume on close.
    const canTrap = () => acceptsModalInput(layer) && !element.closest('[inert]')
    if (canTrap() && !element.contains(document.activeElement)) focusFirstIn(element)

    const onFocus = (event: FocusEvent) => {
      const target = event.target
      if (!(target instanceof Node)) return
      if (!canTrap() || element.contains(target)) return
      if (inLayerAbove(layer, target) || trapAbove(layer)) return
      focusFirstIn(element)
    }
    const onKey = (event: KeyboardEvent) => {
      if (!canTrap()) return
      if (event.key === 'Escape') {
        const escape = onEscape()
        if (!escape || !ownsEscape(layer, event)) return
        event.preventDefault()
        escape()
        return
      }
      // A trap or dialog open on top owns Tab wherever focus sits, even on the page body.
      const active = document.activeElement
      if (event.defaultPrevented || trapAbove(layer) || (active && inLayerAbove(layer, active))) return
      cycleTab(event, element)
    }
    document.addEventListener('focusin', onFocus)
    document.addEventListener('keydown', onKey)
    onCleanup(() => {
      document.removeEventListener('focusin', onFocus)
      document.removeEventListener('keydown', onKey)
      closeLayer()
      if (acceptsModalInput(layer) && returnFocus?.isConnected && !returnFocus.closest('[inert]')) {
        returnFocus.focus({ preventScroll: true })
      }
    })
  }, { immediate: true, flush: 'post' })
}
