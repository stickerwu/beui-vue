import { getCurrentInstance, type MaybeRefOrGetter, toValue, watch } from 'vue'
import { inDescendantLayer, inLayerAbove, inOtherLayer, type Layer, openLayer, ownsEscape } from './layers'

/**
 * What the dismissing gesture does to the control it landed on.
 *
 * `"pass-through"` is the platform norm (native popover light-dismiss): the
 * tap closes the overlay *and* activates whatever was under it. Use
 * `"consume"` where the open overlay sits over or beside controls that would
 * be costly to trigger by accident - the dismissal then swallows the
 * activation too, so the gesture only closes.
 */
export type DismissBehavior = 'pass-through' | 'consume'

/** What closed the overlay: Escape, a pointerdown outside it, or focus leaving it. */
export type DismissReason = 'escape' | 'pointer' | 'focus'

export interface DismissOptions {
  /** Default `"pass-through"`. */
  behavior?: DismissBehavior
  /** Dismiss on Escape as well. Default true. */
  escape?: boolean
  /** Dismiss when focus moves outside, as a combobox does on Tab. Default false. */
  focusOutside?: boolean
  /**
   * Dismiss on a pointerdown outside. Default true. Turn it off for an overlay
   * whose own backdrop handles presses and only needs Escape and layering.
   */
  outsidePress?: boolean
  /** Return true for an outside target that should *not* dismiss. */
  ignore?: (target: Element) => boolean
  /** Optional boundary other layers use for presses and focus, independent of `target` and `ignore`. */
  layerRef?: DismissTarget
}

/** A template ref (element or component), a getter, or null when `ignore` says what is inside. */
export type DismissTarget = MaybeRefOrGetter<unknown> | null

function nodeOf(target: unknown): Node | null {
  if (!target) return null
  if (target instanceof Node) return target
  const node = (target as { $el?: unknown }).$el
  return node instanceof Node ? node : null
}

// preventDefault on pointerdown does not suppress the click that follows, so
// consuming a gesture means swallowing that click itself. The swallower
// deliberately outlives the watcher that installed it - the dismissal it
// belongs to has already closed by the time the click lands. Only the browser's
// own click for this press ends the wait; a click a script or another control
// dispatches during it must neither end it nor be swallowed, or the real click
// would then reach the target. A press dragged away earns no click at all, so
// the next task releases the wait (a click, when one comes, is dispatched before
// timers). Next pointerdown, pointercancel and keydown release it too.
export function consumeActivation(source: Event) {
  let pointerHeld = source instanceof PointerEvent
  const swallow = (event: MouseEvent) => {
    // Only a real primary click: an assistive-technology or keyboard activation
    // arrives trusted with `detail` 0 and must still reach the control.
    if (!event.isTrusted || event.detail === 0 || event.button !== 0) return
    release()
    event.preventDefault()
    event.stopPropagation()
  }
  const restart = (event: Event) => {
    if (event !== source) release()
  }
  const up = (event: PointerEvent) => {
    if (!event.isTrusted || (source instanceof PointerEvent && event.pointerId !== source.pointerId)) return
    pointerHeld = false
    setTimeout(release, 0)
  }
  // A keyboard activation may run while the original mouse button is down.
  const onKey = () => { if (!pointerHeld) release() }
  const release = () => {
    window.removeEventListener('click', swallow, true)
    window.removeEventListener('pointerdown', restart, true)
    window.removeEventListener('pointercancel', restart, true)
    window.removeEventListener('pointerup', up, true)
    window.removeEventListener('keydown', onKey, true)
  }
  window.addEventListener('click', swallow, true)
  window.addEventListener('pointerdown', restart, true)
  window.addEventListener('pointercancel', restart, true)
  window.addEventListener('pointerup', up, true)
  window.addEventListener('keydown', onKey, true)
}

/**
 * Close an open overlay on Escape or a pointerdown outside `target`. Pass
 * `null` for `target` when what counts as inside isn't one element, and say so
 * with `ignore` instead. Port of `useDismiss`.
 *
 * The pointerdown listener is capture-phase: a bubble-phase one is blinded by
 * any handler in between that stops propagation, and an overlay cannot know
 * what it is layered over.
 *
 * Each open dismissal is a layer in `core/layers.ts`, so only the innermost
 * open overlay answers Escape (a menu inside a drawer closes, the drawer
 * stays), and a drawer's focus trap leaves focus in a menu it teleported out.
 * `onDismiss` and `ignore` are read when an event arrives, so they may close
 * over reactive state.
 */
export function useDismiss(
  open: MaybeRefOrGetter<boolean>,
  onDismiss: (reason: DismissReason) => void,
  target: DismissTarget,
  options: DismissOptions = {},
) {
  const { behavior = 'pass-through', escape: dismissOnEscape = true, focusOutside = false, outsidePress = true, ignore, layerRef } = options
  // The component this overlay belongs to, so a layer opened above by one of its
  // own descendants (a menu inside a popover) is not an outside press.
  const owner = getCurrentInstance()
  // The layer of the current open session, for a panel that handles a key itself
  // (a context menu's keydown) and must first ask whether a layer opened on top
  // of it, such as a tooltip on one of its rows, should answer instead.
  let current: Layer | null = null
  watch(() => Boolean(toValue(open)), (isOpen, _, onCleanup) => {
    if (!isOpen || typeof document === 'undefined') return
    const inside = (node: Node) =>
      Boolean(nodeOf(target === null ? null : toValue(target))?.contains(node))
      || (node instanceof Element && Boolean(ignore?.(node)))
    const layer: Layer = {
      contains: layerRef == null ? inside : node => Boolean(nodeOf(toValue(layerRef))?.contains(node)),
      escape: dismissOnEscape,
      owner,
    }
    current = layer
    const closeLayer = openLayer(layer)
    const onKey = (event: KeyboardEvent) => {
      if (!dismissOnEscape || event.key !== 'Escape' || !ownsEscape(layer, event)) return
      event.preventDefault()
      onDismiss('escape')
    }
    const onPointer = (event: PointerEvent) => {
      const node = event.target as Element | null
      if (!node || inside(node)) return
      // A press on a teleported surface above this overlay belongs to that layer.
      if (inLayerAbove(layer, node)) return
      // Outside this overlay, but inside another open one: the gesture is that
      // overlay's to answer, and swallowing its click from behind would cost
      // the user the control they actually aimed at.
      if (behavior === 'consume' && !inOtherLayer(layer, node, { traps: false })) consumeActivation(event)
      onDismiss('pointer')
    }
    const onFocus = (event: FocusEvent) => {
      const node = event.target
      if (node instanceof Node && !inside(node) && !inDescendantLayer(layer, node)) onDismiss('focus')
    }
    window.addEventListener('keydown', onKey)
    if (outsidePress) window.addEventListener('pointerdown', onPointer, true)
    if (focusOutside) window.addEventListener('focusin', onFocus)
    onCleanup(() => {
      if (current === layer) current = null
      closeLayer()
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onPointer, true)
      window.removeEventListener('focusin', onFocus)
    })
  }, { immediate: true })

  return {
    /** Whether Escape is this overlay's to answer: it was the innermost open layer when the key went down. */
    isEscapeOwner: (event: KeyboardEvent) => current !== null && ownsEscape(current, event),
  }
}
