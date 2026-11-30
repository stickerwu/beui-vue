import { onScopeDispose, toValue, watch, type MaybeRefOrGetter } from 'vue'

/** How long typed letters keep building one typeahead query, in ms. */
export const TYPEAHEAD_RESET = 500

/**
 * The enabled rows of one menu panel, in order. Rows carry `data-menu-item`
 * and the panel's `data-level`, so a submenu rendered inside the panel keeps
 * its own rows to itself. Port of `enabledItems` in
 * `components/motion/menu/use-menu-navigation.ts`.
 */
export function enabledItems(panel: HTMLElement | null | undefined) {
  if (!panel) return []
  return Array.from(panel.querySelectorAll<HTMLElement>(`[data-menu-item][data-level="${panel.dataset.level}"]:not([data-disabled])`))
}

/**
 * Arrow keys, Home, End and typeahead for a menu panel. The returned handler
 * moves focus between the panel's rows and says whether it used the key.
 * Typeahead matches a row's `data-text-value`, or its text. Port of
 * `useMenuNavigation`; call it in `setup`, the typeahead timer is cleared with
 * the component.
 *
 * Pass the menu's `open` state when the panel outlives its session (a context
 * menu unmounts its panel but keeps this composable): a query typed before it
 * closed would otherwise carry into the next one. Without it the panel is
 * assumed to mount fresh for each session, as a dropdown menu does.
 *
 * `invocation` is the stronger signal for a panel that can be reopened without
 * `open` changing - a close and an open in one batch, or a second request inside
 * the typeahead window. It changes on every request, so no query spans two.
 */
export function useMenuNavigation(open?: MaybeRefOrGetter<boolean>, invocation?: MaybeRefOrGetter<unknown>) {
  let query = ''
  let timer: ReturnType<typeof setTimeout> | undefined
  const reset = () => {
    query = ''
    clearTimeout(timer)
    timer = undefined
  }
  onScopeDispose(reset)
  if (open) {
    // Both edges: a menu that closes should not remember, and one that reopens
    // mid-flight (a chained close and open) should not either.
    watch(() => toValue(open), reset, { flush: 'post' })
  }
  if (invocation) watch(() => toValue(invocation), reset, { flush: 'post' })

  return (event: KeyboardEvent, panel: HTMLElement | null | undefined): boolean => {
    const items = enabledItems(panel)
    const index = items.indexOf(event.target as HTMLElement)
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (items.length === 0) return true
      const step = event.key === 'ArrowDown' ? 1 : -1
      const next = index < 0 ? (step === 1 ? 0 : items.length - 1) : (index + step + items.length) % items.length
      items[next]?.focus()
      return true
    }
    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault()
      items[event.key === 'Home' ? 0 : items.length - 1]?.focus()
      return true
    }
    const typed = event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey
    // A space with nothing typed yet presses the row instead.
    if (!typed || (event.key === ' ' && query === '')) return false
    query += event.key.toLocaleLowerCase()
    clearTimeout(timer)
    timer = setTimeout(() => { query = '' }, TYPEAHEAD_RESET)
    // Start after the current row, so repeating a letter cycles its matches.
    const ordered = [...items.slice(index + 1), ...items.slice(0, index + 1)]
    const typedSoFar = query
    const repeated = typedSoFar.length > 1 && [...typedSoFar].every(char => char === typedSoFar[0])
    const needle = repeated ? typedSoFar[0]! : typedSoFar
    const match = ordered.find(item => (item.dataset.textValue ?? item.textContent ?? '').trim().toLocaleLowerCase().startsWith(needle))
    if (!match) return false
    event.preventDefault()
    match.focus()
    return true
  }
}
