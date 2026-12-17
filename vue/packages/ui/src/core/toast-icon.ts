import { h, type FunctionalComponent } from 'vue'
import type { ToastStatus } from './toasts'

// The glyph is filled with the status colour (the wrapper sets `color`); its
// mark is cut out in the toast's own surface colour, so it reads the same in
// light and dark. Internal to the toast stack.
const MARK = 'var(--beui-background, #fff)'
const line = { stroke: MARK, 'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }

function svg(children: ReturnType<typeof h>[], spin = false) {
  return h('svg', {
    'aria-hidden': 'true',
    width: 16,
    height: 16,
    viewBox: '0 0 16 16',
    fill: 'none',
    class: spin ? 'be-toast-spin' : undefined,
  }, children)
}

/** The 16px status glyph. `neutral` has none. */
export const ToastStatusIcon: FunctionalComponent<{ status: ToastStatus }> = ({ status }) => {
  switch (status) {
    case 'success':
      return svg([
        h('circle', { cx: 8, cy: 8, r: 7, fill: 'currentColor' }),
        h('path', { d: 'M5 8.2l2 2 4-4.2', ...line }),
      ])
    case 'error':
      return svg([
        h('circle', { cx: 8, cy: 8, r: 7, fill: 'currentColor' }),
        h('path', { d: 'M8 4.6v4', ...line }),
        h('circle', { cx: 8, cy: 11.2, r: 0.9, fill: MARK }),
      ])
    case 'warning':
      return svg([
        h('path', { d: 'M7.13 1.9a1 1 0 0 1 1.74 0l6.1 10.6a1 1 0 0 1-.87 1.5H1.9a1 1 0 0 1-.87-1.5z', fill: 'currentColor' }),
        h('path', { d: 'M8 5.6v3.4', ...line }),
        h('circle', { cx: 8, cy: 11.3, r: 0.9, fill: MARK }),
      ])
    case 'info':
      return svg([
        h('circle', { cx: 8, cy: 8, r: 7, fill: 'currentColor' }),
        h('path', { d: 'M8 7.4v3.8', ...line }),
        h('circle', { cx: 8, cy: 4.9, r: 0.9, fill: MARK }),
      ])
    case 'loading':
      return svg([
        h('circle', { cx: 8, cy: 8, r: 6.2, stroke: 'currentColor', 'stroke-opacity': 0.15, 'stroke-width': 1.8 }),
        h('path', { d: 'M8 1.8a6.2 6.2 0 0 1 6.2 6.2', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round' }),
      ], true)
    default:
      return null
  }
}
ToastStatusIcon.props = ['status']
