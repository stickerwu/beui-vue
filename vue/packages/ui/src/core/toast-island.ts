import type { PanInfo } from 'motion-v'
import { inject, type FunctionalComponent, type InjectionKey, type VNode, type VNodeChild } from 'vue'
import { easeOut } from './motion'
import type { AnimatedToast, ToastClassNames, ToastPosition, ToastStatus } from './toasts'

// Internal to the toast stack (not exported from the package): the island's
// motion constants, the context its parts share, and two DOM helpers.

/** The island blooms out of a dot this size and folds back into one. */
export const DOT = 40
/**
 * One radius, never animated: the browser clamps it to half the height, so the
 * dot, the pill and the card all fall out of the size spring.
 */
export const RADIUS = 20
/** Closing waits a beat, so a shell resizing under the pointer never flaps. */
export const COLLAPSE_DELAY = 120
/**
 * The island's size spring. Less bounce than SPRING_MORPH: a toast resizes
 * often, and an overshooting height reads as a wobble. Local because only this
 * shell morphs between so many sizes (upstream `ISLAND_SPRING`).
 */
export const ISLAND_SPRING = { type: 'spring', duration: 0.45, bounce: 0.08 } as const
export const FOLD = { duration: 0.25, ease: easeOut } as const
export const FADE = { duration: 0.12, ease: easeOut } as const
/**
 * New content blooms in once the shell is most of the way open, instead of
 * riding the whole spring, so it is never seen half clipped.
 */
export const CONTENT_IN = {
  default: ISLAND_SPRING,
  opacity: { duration: 0.18, delay: 0.05, ease: easeOut },
  filter: { duration: 0.22, delay: 0.05, ease: easeOut },
} as const
/** Overlaps the incoming fade, so a swap is a crossfade and never a blank blink. */
export const CONTENT_OUT = { duration: 0.1, ease: easeOut } as const
/** A status change (loading to success) morphs the icon and text in place. */
export const SWAP = { duration: 0.24, ease: easeOut } as const

/** A swipe this far (px) or this fast (px/s) dismisses. */
const SWIPE_DISTANCE = 72
const SWIPE_SPEED = 520
export const swiped = (info: PanInfo) =>
  Math.abs(info.offset.x) > SWIPE_DISTANCE || Math.abs(info.velocity.x) > SWIPE_SPEED

export type AnchorX = 'left' | 'right'
export type AnchorY = 'top' | 'bottom'

export function anchorsOf(position: ToastPosition) {
  const anchorX: AnchorX = position.endsWith('right') ? 'right' : 'left'
  const anchorY: AnchorY = position.startsWith('bottom') ? 'bottom' : 'top'
  // Outgoing content holds the corner it was pinned to while it fades.
  const origin = `${anchorY} ${position.endsWith('center') ? 'center' : anchorX}`
  return { anchorX, anchorY, origin }
}

export type ToastLabels = { dismiss: string; region: string; more: (count: number) => string }

/** What every part of one stack reads: the stack's props, strings and slots. */
export type ToastContext = {
  readonly dismiss?: (id: string) => void
  readonly classNames?: ToastClassNames
  readonly icons?: Partial<Record<ToastStatus, VNodeChild>>
  readonly labels: ToastLabels
  readonly reduce: boolean
  /** The `toast` / `renderToast` slot, when the stack was given one. */
  readonly renderToast?: (toast: AnimatedToast) => VNodeChild
  /** The `icon` slot, when the stack was given one. */
  readonly renderIcon?: (toast: AnimatedToast, status: ToastStatus) => VNodeChild
  readonly onPause?: () => void
  readonly onResume?: () => void
}

export const toastContextKey: InjectionKey<ToastContext> = Symbol('animated-toast-stack')

export function injectToastContext(): ToastContext {
  const context = inject(toastContextKey)
  if (!context) throw Error('Toast parts must render inside AnimatedToastStack')
  return context
}

/** The island's `popAnchor().pin`, for the parts that leave through popLayout inside it. */
export const toastPinKey: InjectionKey<(vnode: VNode) => void> = Symbol('animated-toast-pin')

/** Renders a `VNodeChild` (a string, a number or vnodes) handed over in data. */
export const ToastContent: FunctionalComponent<{ value: VNodeChild }> = ({ value }) => value
ToastContent.props = ['value']

/** A stable key for content that may be a vnode: only strings and numbers name themselves. */
export const textKey = (value: VNodeChild) => (typeof value === 'string' || typeof value === 'number' ? String(value) : '')

type PopBox = { width: number; height: number; top: number; left: number; right: number; bottom: number }

/** Marks an element that may leave through `popLayout`: `corner` pins it to the island's corner, `start` to the top left. */
export const POP_ATTR = 'data-toast-pop'

/**
 * `AnimatePresence mode="popLayout"` lifts a leaving element out of the flow so
 * the rest can close up around it. React measures every leaving element before
 * the commit touches the DOM and pins each by `anchorX` and `anchorY` at its
 * exact computed size. motion-v measures each one as Vue removes it (so a
 * second leaving row is measured after the first already left the flow) and
 * pins by the top edge only, at whole pixels. This finishes the job the React
 * way: `measure` every candidate in the island's `onBeforeUpdate`, then `pin`
 * from the leaving element's `@vue:unmounted`, once motion-v has popped it.
 */
export function popAnchor(anchors: () => { x: AnchorX; y: AnchorY }) {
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
