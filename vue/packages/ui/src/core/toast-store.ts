import { shallowRef, type VNodeChild } from 'vue'
import { nextToastId, trackPromise, upsertToast } from './toast-core'
import type { AnimatedToast, ToastCallOptions, ToastContent, ToastInput, ToastPromiseOptions, ToastStatus } from './toasts'

// The global store behind `toast()` and `<Toaster />`. It is module state, so on
// the server (where one module serves every request) nothing is ever kept: a
// `toast()` call there only returns an id, and `<Toaster />` renders after mount.
const client = typeof window !== 'undefined'
const EMPTY: AnimatedToast[] = []
const state = shallowRef<AnimatedToast[]>(EMPTY)

/** The list behind `toast()`. `<Toaster />` reads it; call `toast()` instead of writing to it. */
export const toastStore = {
  toasts: state,
  get: (id: string) => state.value.find(toast => toast.id === id),
  upsert(input: ToastInput) {
    const id = input.id ?? nextToastId()
    if (client) state.value = upsertToast(state.value, { ...input, id })
    return id
  },
  /** Removes one toast, or every toast when no id is given. */
  dismiss(id?: string) {
    if (!client) return
    if (id === undefined) {
      if (state.value.length > 0) state.value = EMPTY
      return
    }
    if (state.value.some(toast => toast.id === id)) state.value = state.value.filter(toast => toast.id !== id)
  },
}

const show = (status: ToastStatus) => (title: ToastContent, options?: ToastCallOptions) =>
  toastStore.upsert({ ...options, status, title })

/**
 * Show a toast from anywhere; render one `<Toaster />` in your app. Returns the
 * id: pass it back in `options.id` to update that toast in place.
 */
export const toast = Object.assign(
  (title: ToastContent, options?: ToastCallOptions) => toastStore.upsert({ status: 'neutral', ...options, title }),
  {
    /** A toast with no icon. */
    message: show('neutral'),
    success: show('success'),
    info: show('info'),
    warning: show('warning'),
    error: show('error'),
    /** Spins and never times out; update it by id when the work is done. */
    loading: show('loading'),
    /** Loading while the promise runs, then success or error. */
    promise: <Data>(promise: Promise<Data> | (() => Promise<Data>), options: ToastPromiseOptions<Data>) =>
      trackPromise(promise, options, {
        upsert: input => toastStore.upsert(input),
        dismiss: id => toastStore.dismiss(id),
        get: id => toastStore.get(id),
      }),
    /** Your own content, given the toast's id, in place of the built-in pill. */
    custom: (render: (id: string) => VNodeChild, options?: ToastCallOptions) => {
      const id = options?.id ?? nextToastId()
      return toastStore.upsert({ ...options, id, title: '', status: 'neutral', jsx: render(id) })
    },
    /** Close one toast, or all of them when called with no id. */
    dismiss: (id?: string) => toastStore.dismiss(id),
    /** The toasts on screen now. */
    getToasts: () => state.value,
  },
)
