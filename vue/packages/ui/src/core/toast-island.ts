import type { PanInfo } from 'motion-v'
import { inject, type FunctionalComponent, type InjectionKey, type VNode, type VNodeChild } from 'vue'
import { easeOut } from './motion'
import type { AnimatedToast, ToastClassNames, ToastContent, ToastPosition, ToastStatus, ToastSwipeDirection } from './toasts'

// Internal to the toast stack (not exported from the package): its motion
// constants, the context its parts share, and the DOM helpers.

/** Older toasts tuck behind the newest: each one this many px further back... */
export const TUCK = 6
/** ...and this much smaller. */
export const SHRINK = 0.05
/** Back layers drawn behind the newest toast while the stack is closed. */
export const BACK_LAYERS = 2
/** Toasts rise this far as they arrive and drop it again as they leave. */
export const RISE = 8
/** Closing waits a beat, so moving the pointer across the gap between two toasts never folds the list. */
export const COLLAPSE_DELAY = 120
export const ENTER = { duration: 0.22, ease: easeOut } as const
export const EXIT = { duration: 0.16, ease: easeOut } as const
export const FADE = { duration: 0.12, ease: easeOut } as const
/** A status change (loading to success) swaps the icon and text in place. */
export const SWAP = { duration: 0.2, ease: easeOut } as const

/** A swipe this far (px) or this fast (px/s) dismisses. */
const SWIPE_DISTANCE = 48
const SWIPE_SPEED = 500

/** The direction a drag ended in, or null when it was too short and slow, or not an allowed direction. */
export function swipeOf(info: PanInfo, directions: readonly ToastSwipeDirection[]): ToastSwipeDirection | null {
  const { x, y } = info.offset
  const along = Math.abs(x) >= Math.abs(y)
  const direction: ToastSwipeDirection = along ? (x < 0 ? 'left' : 'right') : y < 0 ? 'top' : 'bottom'
  const distance = along ? Math.abs(x) : Math.abs(y)
  const speed = Math.abs(along ? info.velocity.x : info.velocity.y)
  if (!directions.includes(direction) || (distance < SWIPE_DISTANCE && speed < SWIPE_SPEED)) return null
  return direction
}

/** Where a swiped toast flies to. */
export function flingOf(direction: ToastSwipeDirection) {
  const sign = direction === 'left' || direction === 'top' ? -1 : 1
  return direction === 'left' || direction === 'right' ? { x: sign * 120, y: 0 } : { x: 0, y: sign * 48 }
}

export type AnchorX = 'left' | 'right'
export type AnchorY = 'top' | 'bottom'

export function anchorsOf(position: ToastPosition) {
  const anchorX: AnchorX = position.endsWith('right') ? 'right' : 'left'
  const anchorY: AnchorY = position.startsWith('bottom') ? 'bottom' : 'top'
  return { anchorX, anchorY }
}

export type ToastLabels = { dismiss: string, region: string }

/** What every part of one stack reads: the stack's props, strings and slots. */
export type ToastContext = {
  /** Set when the stack can close toasts: swipes and close buttons work only then. */
  readonly dismiss?: (id: string) => void
  /** Closes a toast by hand: its own `onDismiss`, then the stack's. */
  readonly close: (toast: AnimatedToast) => void
  readonly classNames?: ToastClassNames
  readonly icons?: Partial<Record<ToastStatus, VNodeChild>>
  readonly labels: ToastLabels
  readonly reduce: boolean
  readonly closeButton: boolean
  readonly richColors: boolean
  /** The `toast` / `renderToast` slot, when the stack was given one. */
  readonly renderToast?: (toast: AnimatedToast) => VNodeChild
  /** The `icon` slot, when the stack was given one. */
  readonly renderIcon?: (toast: AnimatedToast, status: ToastStatus) => VNodeChild
  /** Someone started or stopped reading the stack (hover, focus or a tap). */
  readonly onReadingChange: (reading: boolean) => void
}

export const toastContextKey: InjectionKey<ToastContext> = Symbol('animated-toast-stack')

export function injectToastContext(): ToastContext {
  const context = inject(toastContextKey)
  if (!context) throw Error('Toast parts must render inside AnimatedToastStack')
  return context
}

/** The stack's `popAnchor().pin`, for the parts that leave through popLayout inside it. */
export const toastPinKey: InjectionKey<(vnode: VNode) => void> = Symbol('animated-toast-pin')

/**
 * Read by a row when it leaves, not when it renders: the ids still in the stack
 * tell a row that stepped back from one that was dismissed. Mutated by the stack.
 */
export type ToastExitState = { ids: Set<string> }
export const toastExitKey: InjectionKey<ToastExitState> = Symbol('animated-toast-exit')

/** Renders content handed over in data: a string, a number, vnodes, or a function returning them. */
export const ToastNode: FunctionalComponent<{ value: ToastContent }> = ({ value }) => (typeof value === 'function' ? value() : value)
ToastNode.props = ['value']

/** A stable key for content that may be a vnode: only strings and numbers name themselves. */
export const textKey = (value: ToastContent) => (typeof value === 'string' || typeof value === 'number' ? String(value) : '')

type PopBox = { width: number, height: number, top: number, left: number, right: number, bottom: number }

/** Marks an element that may leave through `popLayout`: `corner` pins it to the stack's corner, `start` to the top left. */
export const POP_ATTR = 'data-toast-pop'

/**
 * `AnimatePresence mode="popLayout"` lifts a leaving element out of the flow so
 * the rest can close up around it. React measures every leaving element before
 * the commit touches the DOM and pins each by `anchorX` and `anchorY` at its
 * exact computed size. motion-v measures each one as Vue removes it (so a
 * second leaving row is measured after the first already left the flow) and
 * pins by the top edge only, at whole pixels. This finishes the job the React
 * way: `measure` every candidate in the stack's `onBeforeUpdate`, then `pin`
 * from the leaving element's `@vue:unmounted`, once motion-v has popped it.
 */
export function popAnchor(anchors: () => { x: AnchorX, y: AnchorY }) {
  const boxes = new WeakMap<Element, PopBox>()
  function box(element: HTMLElement): PopBox {
    const parent = element.offsetParent
    const style = getComputedStyle(element)
    const width = Number.parseFloat(style.width)
    const height = Number.parseFloat(style.height)
    const parentWidth = parent instanceof HTMLElement ? parent.offsetWidth || 0 : 0
    const parentHeight = parent instanceof HTMLElement ? parent.offsetHeight || 0 : 0
    return {
      width,
      height,
      top: element.offsetTop,
      left: element.offsetLeft,
      right: parentWidth - width - element.offsetLeft,
      bottom: parentHeight - height - element.offsetTop,
    }
  }
  return {
    measure(root: Element | null | undefined) {
      if (!root) return
      for (const element of root.querySelectorAll<HTMLElement>(`[${POP_ATTR}]`)) {
        // Already leaving: it keeps the pin it got when it left.
        if (element.dataset.motionPopId) continue
        boxes.set(element, box(element))
      }
    },
    pin(vnode: VNode) {
      const element = vnode.el
      if (!(element instanceof HTMLElement)) return
      const measured = boxes.get(element)
      boxes.delete(element)
      // Only an element that is still on screen, leaving through popLayout.
      if (!measured || !measured.width || !measured.height || !element.isConnected || !element.dataset.motionPopId) return
      const { x, y } = element.getAttribute(POP_ATTR) === 'corner' ? anchors() : { x: 'left', y: 'top' }
      const set = (name: string, value: string) => element.style.setProperty(name, value, 'important')
      set('position', 'absolute')
      set('width', `${measured.width}px`)
      set('height', `${measured.height}px`)
      set('left', x === 'left' ? `${measured.left}px` : 'auto')
      set('right', x === 'right' ? `${measured.right}px` : 'auto')
      set('top', y === 'top' ? `${measured.top}px` : 'auto')
      set('bottom', y === 'bottom' ? `${measured.bottom}px` : 'auto')
    },
  }
}
