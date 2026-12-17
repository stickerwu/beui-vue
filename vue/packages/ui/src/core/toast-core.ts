import { isVNode } from 'vue'
import type { AnimatedToast, ToastCallOptions, ToastContent, ToastInput, ToastPromiseOptions, ToastStatus } from './toasts'

// Internal to the toast stack (not exported from the package): the pure helpers
// the hook and the global store share. Nothing here touches the DOM or holds
// state, so it is safe to import on the server.

let seed = 0
/** A fresh toast id. */
export const nextToastId = () => `toast-${Date.now().toString(36)}-${seed++}`

/**
 * Adds a toast, or updates the one with the same id in place. An update keeps
 * its countdown unless it sets a new `duration`; a loading toast that settles
 * gets a fresh one, because a loading toast never counted down.
 */
export function upsertToast(list: readonly AnimatedToast[], input: ToastInput, limit?: number): AnimatedToast[] {
  const id = input.id ?? nextToastId()
  const existing = list.find(toast => toast.id === id)
  if (existing) {
    const settled = existing.status === 'loading' && input.status !== undefined && input.status !== 'loading'
    return list.map(toast => toast.id === id
      ? {
          ...toast,
          ...input,
          id,
          createdAt: input.duration === undefined && !settled ? toast.createdAt : Date.now(),
        }
      : toast)
  }
  const next: AnimatedToast[] = [...list, { dismissible: true, ...input, id, createdAt: Date.now() }]
  return typeof limit === 'number' ? next.slice(-Math.max(1, limit)) : next
}

type Resolved = ToastCallOptions & { title?: ToastContent }

async function resolveResult(result: unknown, value: unknown): Promise<Resolved> {
  const out = typeof result === 'function' ? await (result as (data: unknown) => unknown)(value) : result
  // Options with a title, or just the title.
  if (out && typeof out === 'object' && !isVNode(out) && !Array.isArray(out) && 'title' in out) return out as Resolved
  return { title: out as ToastContent }
}

/** What a promise toast needs from the list it lives in. */
export type PromiseApi = {
  upsert: (input: ToastInput) => string
  dismiss: (id: string) => void
  get: (id: string) => AnimatedToast | undefined
}

/**
 * Shows a loading toast for a promise and turns it into success or error when
 * it settles. Returns the toast id (undefined without `loading`) and `unwrap`,
 * which resolves or rejects with the promise's own result.
 *
 * A result that arrives late never revives or overwrites anything: once the
 * loading toast has been dismissed, trimmed away or replaced by a newer toast
 * with the same id, the settled result is dropped. The same holds without
 * `loading` when an `id` is given: the toast that sat on that id when the call
 * was made (or nothing) is the one the result may settle.
 *
 * A promise function that throws synchronously is treated like a rejection.
 */
export function trackPromise<Data>(
  promise: Promise<Data> | (() => Promise<Data>),
  options: ToastPromiseOptions<Data>,
  api: PromiseApi,
) {
  const { loading, success, error, description, finally: onFinally, ...rest } = options
  let id = rest.id
  // The exact toast this call may settle. Any other write to that id (a
  // dismissal, a newer toast, another update) makes it a different object.
  // With `loading` it is the toast just put on screen. Without it but with an
  // `id`, it is whatever sat on that id now, possibly nothing: a toast that
  // shows up there later is someone else's. Without either, the result gets a
  // fresh id that nobody else can hold.
  let owned: AnimatedToast | undefined
  if (loading !== undefined) {
    id = api.upsert({
      ...rest,
      id,
      status: 'loading',
      title: loading,
      description: typeof description === 'function' ? undefined : description,
    })
    owned = api.get(id)
  } else if (id !== undefined) {
    owned = api.get(id)
  }
  const tracked = id !== undefined
  const stillOwned = () => {
    if (!tracked) return true
    const current = id === undefined ? undefined : api.get(id)
    return current === owned && (loading === undefined || owned !== undefined)
  }

  const settle = async (status: ToastStatus, result: unknown, value: unknown) => {
    if (result === undefined) {
      // Nothing to show for this outcome: a loading toast would spin forever.
      if (id && stillOwned()) api.dismiss(id)
      return
    }
    const resolved = await resolveResult(result, value)
    const text = typeof description === 'function'
      ? await (description as (data: unknown) => ToastContent | Promise<ToastContent>)(value)
      : description
    // Resolving may take a while: look again before writing.
    if (!stillOwned()) return
    id = api.upsert({ ...rest, id, status, description: text, ...resolved, title: resolved.title ?? '' })
    owned = api.get(id)
  }

  // Called inside the executor so that a synchronous throw becomes a rejection
  // and settles through the same error path, `finally` and `unwrap` included.
  const run = new Promise<Data>((resolve) => {
    resolve(typeof promise === 'function' ? promise() : promise)
  })
  const done = run
    .then(
      async (value) => {
        // A fetch Response that failed counts as an error, as it does in Sonner.
        if (typeof Response !== 'undefined' && value instanceof Response && !value.ok) {
          await settle('error', error, `HTTP error! status: ${value.status}`)
        } else if (value instanceof Error) {
          await settle('error', error, value)
        } else {
          await settle('success', success, value)
        }
      },
      reason => settle('error', error, reason),
    )
    .finally(() => onFinally?.())

  const unwrap = () => done.then(() => run)
  return { id, unwrap }
}
