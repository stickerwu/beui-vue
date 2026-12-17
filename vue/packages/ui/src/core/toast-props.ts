import type { VNodeChild } from 'vue'
import type {
  AnimatedToast,
  AnimatedToastStackMessages,
  ToastClassNames,
  ToastOffset,
  ToastPosition,
  ToastStatus,
  ToastSwipeDirection,
} from './toasts'

/** Public props shared by the controlled stack and the global Toaster. */
export interface AnimatedToastStackProps {
  /** Toasts to show, oldest first. Usually the toasts from useAnimatedToastStack. */
  toasts: readonly AnimatedToast[]
  /** Called with the toast id when it closes. Enables dismissal and timed expiry. */
  onDismiss?: (id: string) => void
  /** Time before an un-timed toast closes, in ms. Default: 4000 */
  duration?: number
  /** Screen corner or edge the stack anchors to. Default: "bottom-right" */
  position?: ToastPosition
  /** Flow or fixed placement. Overrides fixed when set. */
  placement?: 'static' | 'fixed' | 'absolute'
  /** Shorthand for placement="fixed". Default: false */
  fixed?: boolean
  /** Render into a portal. Defaults to true when placement is fixed. */
  portal?: boolean
  /** Element or selector to portal into. Defaults to document.body. */
  portalRoot?: string | Element | null
  /** Space from viewport edges at 640px and wider, in px. Default: 24 */
  offset?: ToastOffset
  /** Space from viewport edges below 640px, in px. Default: 16 */
  mobileOffset?: ToastOffset
  /** How many toasts to keep on screen before the stack expands. Default: 4 */
  maxVisible?: number
  /** Keep the stack expanded. Default: false */
  expand?: boolean
  /** Gap between toasts in the expanded stack, in px. Default: 8 */
  gap?: number
  /** Show a close button on each toast. Default: false */
  closeButton?: boolean
  /** Tint toasts using their status colour. Default: false */
  richColors?: boolean
  /** Directions in which a toast can be swiped away. */
  swipeDirections?: ToastSwipeDirection[]
  /** Keyboard modifiers and codes that focus and open the stack. Empty disables the shortcut. Default: ["altKey", "KeyT"] */
  hotkey?: string[]
  /** Classes merged onto the stack root. */
  className?: string
  /** Classes for each part of the toast. */
  classNames?: ToastClassNames
  /** Icons to use for each toast status. */
  icons?: Partial<Record<ToastStatus, VNodeChild>>
  /** Labels for screen-reader announcements. */
  labels?: Partial<AnimatedToastStackMessages>
  /** Play status sounds. Off by default. Default: false */
  sound?: boolean
  /** Called when someone starts reading the stack. */
  onPause?: () => void
  /** Called when someone stops reading the stack. */
  onResume?: () => void
}
