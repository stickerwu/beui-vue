<script setup lang="ts">
import { Comment, Fragment, cloneVNode, useSlots, type VNode } from 'vue'
import { useRoot } from './menu-shared'

/**
 * Makes its single child the menu trigger: the child keeps its own markup and
 * gains the ARIA state, `data-state` and the open handlers. Port of
 * `DropdownMenuTrigger`.
 */
const props = withDefaults(defineProps<{ disabled?: boolean }>(), { disabled: false })
defineSlots<{
  /** A single focusable element, usually a button. */
  default(): unknown
}>()
const slots = useSlots()
const root = useRoot('DropdownMenuTrigger')

function firstElement(nodes: VNode[]): VNode | undefined {
  for (const node of nodes) {
    if (node.type === Comment) continue
    if (node.type === Fragment && Array.isArray(node.children)) {
      const inner = firstElement(node.children as VNode[])
      if (inner) return inner
      continue
    }
    return node
  }
  return undefined
}

// A functional component, so the slot is read and the open state tracked inside
// its own render: the cloned child re-renders with the menu.
const Trigger = () => {
  const child = firstElement(slots.default?.() ?? [])
  if (!child) throw new Error('<DropdownMenuTrigger> requires a single element')
  return cloneVNode(child, {
    ref: (node: unknown) => {
      const el = (node as { $el?: unknown } | null)?.$el ?? node
      root.triggerEl.value = el instanceof HTMLElement ? el : null
    },
    id: (child.props?.id as string | undefined) ?? root.triggerId,
    'aria-haspopup': 'menu',
    'aria-expanded': root.open.value,
    'aria-controls': root.open.value ? root.menuId : undefined,
    'data-state': root.open.value ? 'open' : 'closed',
    onClick: (event: MouseEvent) => {
      if (event.defaultPrevented || props.disabled) return
      // `detail` is 0 for a click the keyboard synthesized from Enter or Space:
      // that opener wants the first row and no animation, a pointer wants no
      // row picked yet and the menu to grow out of the trigger.
      const keyboard = event.detail === 0
      root.setOpen(!root.open.value, keyboard ? 'first' : 'panel', keyboard)
    },
    onKeydown: (event: KeyboardEvent) => {
      if (event.defaultPrevented || props.disabled) return
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        root.setOpen(true, event.key === 'ArrowDown' ? 'first' : 'last', true)
      }
    },
  }, true)
}
</script>

<template>
  <Trigger />
</template>
