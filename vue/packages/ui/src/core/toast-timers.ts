import { onBeforeUnmount, onMounted, shallowRef, watch } from 'vue'
import { type AnimatedToast, isManagedToast } from './toasts'

// Internal to the toast stack (not exported from the package).

type Timer = {
  /** What started the countdown: a change restarts it. */
  signature: string
  /** Time left while stopped. */
  remaining: number
  /** When it fires, while running. */
  deadline: number
  handle: number | null
}

/**
 * Runs each toast's countdown and calls `onExpire` when one runs out. Every
 * countdown holds while `paused` is true and while the tab is hidden, so a
 * toast never runs out while someone is reading it or away. A loading toast has
 * none; once it settles it gets its full time.
 *
 * Toasts that belong to a `useAnimatedToastStack` hook keep that hook's own
 * countdowns, so they are skipped here. Nothing runs on the server: the clocks
 * start after mount.
 */
export function useToastTimers(
  toasts: () => readonly AnimatedToast[],
  options: {
    duration: () => number
    paused: () => boolean
    /** Without a way to close a toast there is nothing for a countdown to do. */
    enabled: () => boolean
    onExpire: (toast: AnimatedToast) => void
  },
) {
  const timers = new Map<string, Timer>()
  const hidden = shallowRef(false)
  const mounted = shallowRef(false)

  const drop = (id: string) => {
    const entry = timers.get(id)
    if (entry?.handle != null) window.clearTimeout(entry.handle)
    timers.delete(id)
  }
  const stop = (entry: Timer) => {
    if (entry.handle === null) return
    window.clearTimeout(entry.handle)
    entry.handle = null
    entry.remaining = Math.max(entry.deadline - Date.now(), 0)
  }
  const start = (toast: AnimatedToast, entry: Timer) => {
    entry.deadline = Date.now() + entry.remaining
    entry.handle = window.setTimeout(() => {
      timers.delete(toast.id)
      // The toast as it is when time runs out, not as it was when the clock started.
      const current = toasts().find(item => item.id === toast.id) ?? toast
      // A hook that took the toast over after this clock started runs its own.
      if (isManagedToast(current)) return
      options.onExpire(current)
    }, entry.remaining)
  }

  function reconcile() {
    if (!mounted.value) return
    const list = toasts()
    const held = options.paused() || hidden.value
    const live = new Set(list.map(toast => toast.id))
    for (const id of [...timers.keys()]) if (!live.has(id)) drop(id)

    for (const toast of list) {
      const time = toast.duration ?? options.duration()
      if (!options.enabled() || isManagedToast(toast) || toast.status === 'loading' || !(time > 0) || time === Number.POSITIVE_INFINITY) {
        drop(toast.id)
        continue
      }
      const signature = `${toast.createdAt ?? 0}:${time}`
      let entry = timers.get(toast.id)
      if (entry?.signature !== signature) {
        drop(toast.id)
        entry = { signature, remaining: time, deadline: 0, handle: null }
        timers.set(toast.id, entry)
      }
      if (held) stop(entry)
      else if (entry.handle === null) start(toast, entry)
    }
  }

  const sync = () => { hidden.value = document.hidden }
  watch(
    () => [toasts().slice(), options.paused(), hidden.value, options.duration(), options.enabled(), mounted.value] as const,
    reconcile,
    { flush: 'post' },
  )
  onMounted(() => {
    sync()
    document.addEventListener('visibilitychange', sync)
    mounted.value = true
  })
  onBeforeUnmount(() => {
    document.removeEventListener('visibilitychange', sync)
    mounted.value = false
    for (const id of [...timers.keys()]) drop(id)
  })
}
