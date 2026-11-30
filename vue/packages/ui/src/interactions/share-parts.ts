import { h, type Component, type FunctionalComponent, type VNode } from 'vue'

export interface ShareAction {
  /** Unique key, passed to `onAction` when the bubble is pressed. */
  id: string
  /** Bubble name, shown beside it on hover or focus and read as its label. */
  label: string
  /** Icon in the bubble (a component or a vnode), swapped for a check once the action is done. */
  icon: Component | VNode
  /** Shown on the label once the action is done, e.g. "Copied". */
  doneLabel?: string
}

// The default share actions' icons (lucide link, mail and message-circle), at the size the bubbles
// use. A custom action brings its own icon.
function icon(name: string, ...shapes: Array<[string, Record<string, string>]>): FunctionalComponent {
  const Icon: FunctionalComponent = () => h('svg', {
    xmlns: 'http://www.w3.org/2000/svg',
    width: 16,
    height: 16,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': 2,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
  }, shapes.map(([tag, attrs]) => h(tag, attrs)))
  Icon.displayName = name
  return Icon
}

export const ShareLinkIcon = icon('ShareLinkIcon',
  ['path', { d: 'M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71' }],
  ['path', { d: 'M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71' }],
)
export const ShareMailIcon = icon('ShareMailIcon',
  ['path', { d: 'm22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7' }],
  ['rect', { x: '2', y: '4', width: '20', height: '16', rx: '2' }],
)
export const ShareMessageIcon = icon('ShareMessageIcon',
  ['path', { d: 'M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719' }],
)
