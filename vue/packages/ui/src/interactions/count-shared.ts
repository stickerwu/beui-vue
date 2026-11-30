import { computed, shallowRef, type ComputedRef } from 'vue'

/**
 * A value that is either controlled by the parent (`controlled()` returns something) or held here from
 * `initial`. `null` counts as controlled, so a poll can be cleared from outside. `set` only writes the
 * local copy; emitting the change to the parent stays with the component.
 */
export function useControlled<T>(controlled: () => T | undefined, initial: T): { value: ComputedRef<T>, set: (next: T) => void } {
  const local = shallowRef<T>(initial)
  const value = computed(() => {
    const outer = controlled()
    return outer === undefined ? local.value : outer
  })
  function set(next: T) {
    if (controlled() === undefined) local.value = next
  }
  return { value, set }
}

/**
 * Splits `@click` from the attributes a component forwards to its button. The component runs the
 * parent's handler itself, before its own work, so `event.preventDefault()` cancels the change as it
 * does for the React originals.
 */
export function splitClick(attrs: Record<string, unknown>): { onClick: unknown, rest: Record<string, unknown> } {
  const { onClick, ...rest } = attrs
  return { onClick, rest }
}

/** Calls a forwarded `onClick` listener, which Vue may hand over as one function or an array. */
export function runClick(handler: unknown, event: Event) {
  for (const listener of Array.isArray(handler) ? handler : [handler]) {
    if (typeof listener === 'function') listener(event)
  }
}

/** The DOM element behind a template ref, which is the component instance for a `motion` component. */
export function elementOf(node: unknown): HTMLElement | null {
  const element = (node as { $el?: unknown } | null)?.$el ?? node
  return element instanceof HTMLElement ? element : null
}
