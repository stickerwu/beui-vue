import { inject, nextTick, onMounted, onScopeDispose, shallowReactive, shallowRef, ssrContextKey, toRaw, useId, type VNodeChild, watch } from 'vue'
import { trackPromise, upsertToast } from './toast-core'

export type ToastStatus = 'neutral' | 'info' | 'loading' | 'success' | 'warning' | 'error'
export type ToastPosition = `${'top' | 'bottom'}-${'left' | 'center' | 'right'}`
export type ToastSwipeDirection = 'top' | 'right' | 'bottom' | 'left'

/** A node, or a function that returns one when the toast renders. */
export type ToastContent = VNodeChild | (() => VNodeChild)

export type AnimatedToastAction = {
  /** Text of the button. */
  label: VNodeChild
  /**
   * Fires on press, with the toast and the click. The toast then closes; call
   * `event.preventDefault()` to keep it open (actions only).
   */
  onClick: (toast: AnimatedToast, event: MouseEvent) => void
}

export type AnimatedToast = {
  /** Unique key, used to update or dismiss the toast. */
  id: string
  /** Main line, one line that truncates. */
  title: ToastContent
  /** Muted second line, up to 2 lines. Turns the pill into a small card. */
  description?: ToastContent
  /** Sets the icon and its colour; `neutral` shows no icon and `loading` spins and never times out. Default: `neutral` */
  status?: ToastStatus
  /** Icon shown before the title, used when the stack's `icons` has none for the status. */
  icon?: VNodeChild
  /** Pill button at the end, such as Undo, or your own element. Pressing it closes the toast. */
  action?: AnimatedToastAction | VNodeChild
  /** Quiet button before the action, such as Cancel, or your own element. Pressing it closes the toast. */
  cancel?: AnimatedToastAction | VNodeChild
  /** Your own content in place of the built-in pill. `toast.custom` sets it. */
  jsx?: VNodeChild
  /** Time before the toast closes, in ms; 0 or Infinity keeps it open. Default: the stack's `duration` */
  duration?: number
  /** Set to false so the toast can't be swiped or closed by hand. Default: true */
  dismissible?: boolean
  /** Show a close button at the end of the toast. Default: the stack's `closeButton` */
  closeButton?: boolean
  /** Tint the toast in its status colour. Default: the stack's `richColors` */
  richColors?: boolean
  /** Screen edge for this toast; `Toaster` shows it in its own stack there. Default: the toaster's `position` */
  position?: ToastPosition
  /** Which `Toaster` shows it, matched to the toaster's `id`. Default: the toaster without an id */
  toasterId?: string
  /** Classes merged onto this toast's surface. */
  className?: string
  /** Classes for this toast's inner parts, keyed by slot. */
  classNames?: ToastClassNames
  /** Called when someone closes the toast: the close button, a swipe, the action or cancel. */
  onDismiss?: (toast: AnimatedToast) => void
  /** Called when the toast closes because its time ran out. */
  onAutoClose?: (toast: AnimatedToast) => void
  /** When the countdown started, in ms since epoch. Set by the stack. */
  createdAt?: number
}

export type ToastInput = Omit<AnimatedToast, 'id' | 'createdAt'> & { id?: string }

/** Options for one toast from the `toast()` functions: every field of a toast but its title. */
export type ToastCallOptions = Partial<Omit<ToastInput, 'title'>>

type PromiseResult<Data> = ToastContent | ((data: Data) => ToastContent | Promise<ToastContent>)
type PromiseResultWithOptions<Data> =
  | (ToastCallOptions & { title: ToastContent })
  | ((data: Data) => (ToastCallOptions & { title: ToastContent }) | Promise<ToastCallOptions & { title: ToastContent }>)

export type ToastPromiseOptions<Data = unknown> = Omit<ToastCallOptions, 'description' | 'status'> & {
  /** Title while the promise runs. Without it no toast shows until it settles. */
  loading?: ToastContent
  /** Title once it resolves: a node, a function of the result, or options with a `title`. */
  success?: PromiseResult<Data> | PromiseResultWithOptions<Data>
  /** Title once it rejects: a node, a function of the error, or options with a `title`. */
  error?: PromiseResult<unknown> | PromiseResultWithOptions<unknown>
  /** Description for every state, or a function of the result or error. */
  description?: PromiseResult<unknown>
  /** Runs after it settles, either way. */
  finally?: () => void | Promise<void>
}

export type ToastClassNames = {
  /** The anchored layer the stack sits in. */
  root?: string
  /** One toast's list item, which carries its motion. */
  item?: string
  /** The toast's pill or card. */
  surface?: string
  /** The box around the status icon. */
  iconWrap?: string
  /** The column holding the title and description. */
  content?: string
  /** The title text. */
  title?: string
  /** The description text. */
  description?: string
  /** The action button. */
  action?: string
  /** The cancel button. */
  cancel?: string
  /** The close button. */
  close?: string
  /** Not applied yet; the toast has no progress bar. */
  progress?: string
}

/** Space between the stack and the viewport edges: one value, or per side. In px when a number. */
export type ToastOffset =
  | number
  | string
  | { top?: number | string, right?: number | string, bottom?: number | string, left?: number | string }

/** Options of `useAnimatedToastStack`. */
export interface ToastOptions {
  /** Toasts in the stack on first render. */
  initialToasts?: readonly ToastInput[]
  /** Time before a toast without its own `duration` closes, in ms. Default: 4200 */
  defaultDuration?: number
  /** Most toasts kept, at least one. Older ones drop off when a new one arrives. */
  limit?: number
}

/** Upstream's name for {@link ToastOptions}. */
export type UseAnimatedToastStackOptions = ToastOptions

/** English defaults. Override per instance with `labels`. */
export const animatedToastStackMessages = {
  dismiss: 'Dismiss toast',
  /** Accessible name of the stack (a labelled region). */
  region: 'Notifications',
  /** @deprecated The stack no longer prints a +N count; kept so existing `labels` still type-check. */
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

/**
 * Whether a `useAnimatedToastStack` hook is running this toast's countdown. A stack
 * that is handed such a toast leaves its clock to the hook.
 * @internal
 */
export function isManagedToast(toast: AnimatedToast) {
  return Boolean(users.get(toRaw(toast))?.length)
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

/** Hold one notification until release. A stack follows the lifetime in its displayed list. */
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

  const nextId = () => `${prefix}-toast-${++counter}`
  const toasts = shallowRef(initialToasts.reduce<AnimatedToast[]>((list, input) =>
    upsertToast(list, { duration: defaultDuration, ...input, id: input.id ?? nextId() }, limit), []))

  function dismissToast(id: string) {
    toasts.value = toasts.value.filter(item => item.id !== id)
  }
  function clearToasts() {
    toasts.value = []
  }
  /** Add a toast, or update the one with the same `id`. Returns its id. */
  function showToast(input: ToastInput) {
    const id = input.id ?? nextId()
    const exists = toasts.value.some(item => item.id === id)
    const toast = exists ? { ...input, id } : { duration: defaultDuration, ...input, id }
    toasts.value = upsertToast(toasts.value, toast, limit)
    return id
  }
  /** Change a toast in place. A new `duration` restarts its countdown. */
  function updateToast(id: string, patch: Partial<ToastInput>) {
    if (!toasts.value.some(item => item.id === id)) return
    // A new duration restarts the countdown from now; a title or status
    // swap alone must not hand the reader a fresh one.
    toasts.value = upsertToast(toasts.value, { ...(patch as ToastInput), id })
  }
  function setToasts(next: AnimatedToast[] | ((items: AnimatedToast[]) => AnimatedToast[])) {
    toasts.value = typeof next === 'function' ? next(toasts.value) : next
  }
  /** Loading while the promise runs, then success or error. */
  function promise<Data>(work: Promise<Data> | (() => Promise<Data>), options: ToastPromiseOptions<Data>) {
    return trackPromise(work, options, {
      upsert: showToast,
      dismiss: dismissToast,
      get: id => toasts.value.find(item => item.id === id),
    })
  }

  function run(id: string, timer: Timer) {
    timer.deadline = Date.now() + timer.remaining
    timer.handle = window.setTimeout(() => {
      timers.delete(id)
      const current = toasts.value.find(item => item.id === id)
      current?.onAutoClose?.(current)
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

      // `0` (or a negative) means the toast stays until something dismisses it,
      // and a loading toast never times out: it gets its time once it settles.
      if (toast.status === 'loading' || !(duration > 0) || duration === Number.POSITIVE_INFINITY) {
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

  return { toasts, showToast, updateToast, dismissToast, clearToasts, setToasts, promise, pause, resume }
}
