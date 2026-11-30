import { computed, onMounted, shallowRef, watch } from 'vue'

/**
 * Open state for a disclosure that opens or closes itself when a status changes: a tool result that
 * opens while it runs, a todo list that folds when the work completes (the upstream `useStatusOpen`).
 * Controlled through `open`, or uncontrolled from `defaultOpen`.
 *
 * `decide(previous, next)` runs as soon as a new status is seen, before the component renders again,
 * and returns `true` to open, `false` to close, or `undefined` to leave it. An uncontrolled panel
 * flips in that same pass, so it never shows one render in the old state. `onOpenChange` hears about
 * every change `decide` causes, and about the user's own `setOpen` calls.
 *
 * `initialStatus` is the status treated as already seen at mount. Leave it out and mounting is not a
 * change; pass a value to let the first render count as one (a list that mounts already complete).
 */
export function useStatusOpen<Status>(options: {
  status: () => Status
  initialStatus?: Status
  decide: (previous: Status, next: Status) => boolean | undefined
  open: () => boolean | undefined
  defaultOpen: boolean
  onOpenChange?: (open: boolean) => void
}) {
  const { status, decide, open, defaultOpen, onOpenChange } = options
  const local = shallowRef(defaultOpen)
  const current = computed(() => open() ?? local.value)
  let seen: Status = 'initialStatus' in options ? options.initialStatus as Status : status()

  function setOpen(next: boolean) {
    if (next === current.value) return
    if (open() === undefined) local.value = next
    onOpenChange?.(next)
  }

  /** Applies a newly seen status. Returns the new open state when it changed. */
  function apply(next: Status): boolean | undefined {
    const previous = seen
    seen = next
    const wanted = decide(previous, next)
    if (wanted === undefined) return undefined
    const from = current.value
    if (open() === undefined) local.value = wanted
    return wanted !== from ? wanted : undefined
  }

  // A first status that already counts as a change is applied during setup, so the first render is
  // right; the consumer hears about it once mounted.
  const initial = Object.is(seen, status()) ? undefined : apply(status())
  onMounted(() => { if (initial !== undefined) onOpenChange?.(initial) })

  // The default `pre` flush runs before the component renders again.
  watch(status, next => {
    const changed = apply(next)
    if (changed !== undefined) onOpenChange?.(changed)
  })

  return { open: current, setOpen }
}
