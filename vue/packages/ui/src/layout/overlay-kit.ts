// Overlay plumbing for the layout overlays. The implementations live in
// `core/` (one layer stack for the whole library); these re-exports keep the
// older import path working.
import type { MaybeRefOrGetter } from 'vue'
import { useScrollLock } from '../core/scroll-lock'

export { easeDrawer } from '../core/motion'
export { elementOf, focusablesIn } from '../core/focusable'
export { useFocusTrap } from '../core/focus-trap'

/** Hides page scroll while `open`. `fixed` also pins the body, which iOS Safari needs to hold the lock. */
export function useBodyLock(open: MaybeRefOrGetter<boolean>, mode: 'overflow' | 'fixed' = 'overflow') {
  useScrollLock(open, { fixed: mode === 'fixed' })
}
