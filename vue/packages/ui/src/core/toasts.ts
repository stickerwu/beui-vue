import { inject, nextTick, onMounted, onScopeDispose, shallowReactive, shallowRef, ssrContextKey, toRaw, useId, type VNodeChild, watch } from 'vue'

export type ToastStatus = 'neutral' | 'info' | 'loading' | 'success' | 'error'
export type ToastPosition = `${'top' | 'bottom'}-${'left' | 'center' | 'right'}`

export type AnimatedToastAction = {
  /** Text of the action button under the description. */
  label: VNodeChild
  /** Fires when the action button is pressed, with the toast it belongs to. */
  onClick: (toast: AnimatedToast) => void
}

export type AnimatedToast = {
  /** Unique key, used to update or dismiss the toast. */
  id: string
  /** Main line, shown in the closed island and the open list. */
  title: VNodeChild
  /** Muted second line, up to 2 lines, hidden in the closed island. */
  description?: VNodeChild
  /** Sets the icon and its colour; `loading` spins the icon. Default: `neutral` */
  status?: ToastStatus
  /** Icon in the leading chip, used when the stack's `icons` has none for the status. */
  icon?: VNodeChild
  /** Optional button shown under the description. */
  action?: AnimatedToastAction
  /** Time before the toast closes, in ms; 0 keeps it open. Default: the stack's `defaultDuration` */
  duration?: number
  /** Set to false to hide the close button. Default: true */
  dismissible?: boolean
  /** When the countdown started, in ms since epoch. Set by the stack. */
  createdAt?: number
}

export type ToastInput = Omit<AnimatedToast, 'id' | 'createdAt'> & { id?: string }

export type ToastClassNames = {
  /** The anchored layer the island sits in. */
  root?: string
  /** One row of the open list. */
  item?: string
  /** The island itself. */
  surface?: string
  /** The round chip around the status icon. */
  iconWrap?: string
  /** The column holding the title, description and action. */
  content?: string
  /** The title text. */
  title?: string
  /** The description text. */
  description?: string
  /** The action button. */
  action?: string
  /** The close button. */
  close?: string
  /** Not applied yet; the toast has no progress bar. */
  progress?: string
}

export interface ToastOptions {
  /** Toasts in the stack on first render. */
  initialToasts?: readonly ToastInput[]
  /** Time before a toast without its own `duration` closes, in ms. Default: 4200 */
  defaultDuration?: number
  /** Most toasts kept. Older ones drop off when a new one arrives. */
  limit?: number
}

/** Upstream's name for {@link ToastOptions}. */
export type UseAnimatedToastStackOptions = ToastOptions

/** English defaults. Override per instance with `labels`. */
export const animatedToastStackMessages = {
  dismiss: 'Dismiss toast',
  /** Accessible name of the island (a labelled region). */
  region: 'Notifications',
  /** Screen-reader text for the +N count of toasts waiting behind the newest. */
  more: '{count} more',
  /** @deprecated The stack is no longer a list; use `region`. Still honoured when `region` is not set. */
  list: 'Notifications',
}

export type AnimatedToastStackMessages = typeof animatedToastStackMessages

/**
 * A dismissal countdown. `remaining` is what it has left while it is not
 * running; `deadline` is when it fires while it is. `signature` is the
 * `createdAt` + `duration` pair it was started for, so an in-place update that
 * keeps the duration keeps the countdown while one that changes it restarts.
 */
type Timer = { handle?: number, deadline: number, remaining: number, signature: string }

// updateToast publishes a new object for the same countdown. A later use of
// the same id, or the same id in another hook, owns a different lifetime.
type ToastLifetime = { holds: number, onHoldChange?: (held: boolean) => void }
type ToastSource = Map<string, ToastLifetime>
// The same list or toast can belong to multiple mounted hooks. Keep only live
// users, in registration order. A displayed hook list can disambiguate a row;
// a derived list may only identify the row itself.
const users = shallowReactive(new WeakMap<object, ToastSource[]>())

function register(key: object, source: ToastSource) {
  users.set(key, [...(users.get(key) ?? []), source])
}
function unregister(key: object, source: ToastSource) {
  const remaining = users.get(key)?.filter(other => other !== source)
  if (remaining?.length) users.set(key, remaining)
  else users.delete(key)
}
function lifetimeOf(toast: AnimatedToast, list?: readonly AnimatedToast[]) {
  const members = users.get(toRaw(toast))
  if (!members?.length) return
  const owner = list ? users.get(toRaw(list))?.find(source => members.includes(source)) : undefined
  return (owner ?? members[0]).get(toast.id)
}

function changeHold(life: ToastLifetime, held: boolean) {
  if (held) {
    if (++life.holds === 1) life.onHoldChange?.(true)
  } else if (life.holds && --life.holds === 0) life.onHoldChange?.(false)
}

function acquire(life: ToastLifetime | undefined) {
  if (!life) return
  changeHold(life, true)
  let released = false
  return () => {
    if (!released) changeHold(life, false)
    released = true
  }
}

/** Hold one notification until release. An island follows the lifetime in its displayed list. */
export function holdToast(toast: AnimatedToast, list?: () => readonly AnimatedToast[]): (() => void) | undefined {
  if (!list) return acquire(lifetimeOf(toast))
  return watch(
    () => lifetimeOf(toast, list()),
    (life, _, onCleanup) => {
      const release = acquire(life)
      if (release) onCleanup(release)
    },
    { immediate: true, flush: 'post' },
  )
}

// The matching release must use the acquired lifetime, even after the queue
// moved to another hook while this caller was holding the original object.
const focusHolds = new WeakMap<AnimatedToast, (() => void)[]>()
export function toastFocusChanged(toast: AnimatedToast, focused: boolean) {
  const raw = toRaw(toast)
  const holds = focusHolds.get(raw) ?? []
  if (focused) {
    const release = holdToast(raw)
    if (release) {
      holds.push(release)
      focusHolds.set(raw, holds)
    }
  } else {
    holds.shift()?.()
    if (!holds.length) focusHolds.delete(raw)
  }
}

export function useAnimatedToastStack({ initialToasts = [], defaultDuration = 4200, limit }: ToastOptions = {}) {
  const prefix = useId()
  let counter = 0
  let mounted = false
  let disposed = false
  const timers = new Map<string, Timer>()
  const active: ToastSource = new Map()
  let registered = new Set<object>()
  // Countdowns stop while the stack is open (hovered, focused or tapped) and
  // while the tab is hidden, so a toast never runs out while someone is
  // reading it or away.
  const hold = { open: false, hidden: false }
  const held = () => hold.open || hold.hidden

  function create(input: ToastInput): AnimatedToast {
    return {
      duration: defaultDuration,
      dismissible: true,
      ...input,
      id: input.id ?? `${prefix}-toast-${++counter}`,
      createdAt: Date.now(),
    }
  }
  // Only `showToast` trims to `limit`: the initial list and `setToasts` are
  // handed over untouched, exactly as React's state setter takes them.
  const toasts = shallowRef(initialToasts.map(create))

  function dismissToast(id: string) {
    toasts.value = toasts.value.filter(item => item.id !== id)
  }
  function clearToasts() {
    toasts.value = []
  }
  function showToast(input: ToastInput) {
    const toast = create(input)
    const next = [...toasts.value, toast]
    toasts.value = typeof limit === 'number' ? next.slice(-limit) : next
    return toast.id
  }
  function updateToast(id: string, patch: Partial<ToastInput>) {
    toasts.value = toasts.value.map(item => item.id === id
      ? {
          ...item,
          ...patch,
          id,
          // A new duration restarts the countdown from now; a title or status
          // swap alone must not hand the reader a fresh one.
          createdAt: patch.duration === undefined ? item.createdAt : Date.now(),
        }
      : item)
  }
  function setToasts(next: AnimatedToast[] | ((items: AnimatedToast[]) => AnimatedToast[])) {
    toasts.value = typeof next === 'function' ? next(toasts.value) : next
  }

  function run(id: string, timer: Timer) {
    timer.deadline = Date.now() + timer.remaining
    timer.handle = window.setTimeout(() => {
      timers.delete(id)
      dismissToast(id)
    }, Math.max(0, timer.remaining))
  }
  function stop(timer: Timer) {
    if (timer.handle === undefined) return
    window.clearTimeout(timer.handle)
    timer.handle = undefined
    timer.remaining = Math.max(timer.deadline - Date.now(), 0)
  }
  function stopAll() {
    for (const timer of timers.values()) stop(timer)
  }
  function startAll() {
    if (held()) return
    for (const [id, timer] of timers) if (timer.handle === undefined && !active.get(id)?.holds) run(id, timer)
  }

  // Observe list membership synchronously: dismissing and recreating the same
  // id in one tick still ends the old lifetime before the next one begins.
  function syncOwners(list: AnimatedToast[]) {
    const ids = new Set(list.map(toast => toast.id))
    for (const [id, life] of active) {
      if (ids.has(id)) continue
      life.onHoldChange = undefined
      active.delete(id)
      const timer = timers.get(id)
      if (timer) stop(timer)
      timers.delete(id)
    }
    for (const toast of list) {
      const { id } = toast
      let life = active.get(id)
      if (!life) {
        life = { holds: 0, onHoldChange(paused) {
          const timer = timers.get(id)
          if (!timer) return
          if (paused) stop(timer)
          else {
            // An object update can retire the old row before its replacement
            // acquires the same lifetime. Resume only after both are reconciled.
            nextTick(() => {
              if (timers.get(id) === timer && !active.get(id)?.holds && timer.handle === undefined && !held()) run(id, timer)
            })
          }
        } }
        active.set(id, life)
      }
    }
    const next = new Set<object>([toRaw(list), ...list.map(toast => toRaw(toast))])
    for (const key of next) if (!registered.has(key)) register(key, active)
    for (const key of registered) if (!next.has(key)) unregister(key, active)
    registered = next
  }
  // Client setup can hold an initial toast before the first timer is armed.
  // If the app carries an SSR context, wait for mount: renderToString leaves
  // that context on the app even when the same instance is later hydrated.
  const registerInSetup = typeof window !== 'undefined' && !inject(ssrContextKey, null)
  watch(toasts, list => {
    if (registerInSetup || mounted) syncOwners(list)
  }, { immediate: registerInSetup, flush: 'sync' })

  /**
   * Reconcile timers with the current list. React does this in an effect after
   * every commit; Vue reaches the same point with a post-flush watcher, and the
   * mount guard stands in for "effects only run on the client", so a server
   * render never schedules anything.
   */
  function sync() {
    if (!mounted) return
    for (const toast of toasts.value) {
      const duration = toast.duration ?? defaultDuration
      const existing = timers.get(toast.id)

      // `0` (or a negative) means the toast stays until something dismisses it.
      if (duration <= 0) {
        if (existing) {
          window.clearTimeout(existing.handle)
          timers.delete(toast.id)
        }
        continue
      }

      const createdAt = toast.createdAt ?? Date.now()
      const signature = `${createdAt}:${duration}`
      if (existing?.signature === signature) continue
      if (existing) window.clearTimeout(existing.handle)

      // Measured from `createdAt`, so a toast created before this stack mounted
      // only gets what is left of its duration.
      const timer: Timer = {
        deadline: 0,
        remaining: Math.max(duration - (Date.now() - createdAt), 0),
        signature,
      }
      timers.set(toast.id, timer)
      // A toast that arrives while the stack is held waits its full time.
      if (!held() && !active.get(toast.id)?.holds) run(toast.id, timer)
    }
  }

  function onVisibility() {
    hold.hidden = document.hidden
    if (document.hidden) stopAll()
    else startAll()
  }

  watch(toasts, sync, { flush: 'post' })
  onMounted(() => {
    if (disposed) return
    mounted = true
    if (!registerInSetup) syncOwners(toasts.value)
    hold.hidden = document.hidden
    document.addEventListener('visibilitychange', onVisibility)
    sync()
  })
  // Registration starts in setup, so its cleanup belongs to the owning scope
  // even if that scope ends before the component has mounted.
  onScopeDispose(() => {
    disposed = true
    if (mounted) document.removeEventListener('visibilitychange', onVisibility)
    mounted = false
    for (const timer of timers.values()) window.clearTimeout(timer.handle)
    for (const life of active.values()) life.onHoldChange = undefined
    timers.clear()
    active.clear()
    for (const key of registered) unregister(key, active)
    registered.clear()
  })

  /** Stop every countdown, e.g. while the stack is open. Pass to the stack's `@pause`. */
  function pause() {
    hold.open = true
    stopAll()
  }
  /** Restart them with the time each had left. Pass to the stack's `@resume`. */
  function resume() {
    hold.open = false
    startAll()
  }

  return { toasts, showToast, updateToast, dismissToast, clearToasts, setToasts, pause, resume }
}
