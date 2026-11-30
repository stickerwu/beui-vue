/**
 * Helpers for a component that keeps the native `click` listener a parent put on it, so the parent's
 * listener runs first and can call `preventDefault()` to veto what the component would do. With
 * `inheritAttrs: false`, drop the listener from the attributes you bind and call it by hand.
 */

/** The attributes without the `onClick` listener. */
export function withoutClick(attrs: Record<string, unknown>): Record<string, unknown> {
  const { onClick: _onClick, ...rest } = attrs
  return rest
}

/** Runs the parent's `onClick` listener (one function or several) and reports whether it let the click through. */
export function passClick(event: MouseEvent, listener: unknown): boolean {
  for (const fn of ([] as unknown[]).concat(listener ?? [])) (fn as (event: MouseEvent) => void)(event)
  return !event.defaultPrevented
}
