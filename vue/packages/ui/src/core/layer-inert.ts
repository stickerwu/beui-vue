// A body-level panel can be both behind a modal and leaving AnimatePresence.
// Neither owner may undo the other's gate, or remove inert set by the app.
type Reason = 'modal' | 'exit'
const holds = new WeakMap<HTMLElement, { original: boolean, modal: boolean, exit: boolean }>()

export function setLayerInert(element: HTMLElement, reason: Reason, held: boolean) {
  let state = holds.get(element)
  if (!state) {
    if (!held) return
    state = { original: element.inert, modal: false, exit: false }
    holds.set(element, state)
  }
  state[reason] = held
  element.inert = state.original || state.modal || state.exit
  if (!state.modal && !state.exit) holds.delete(element)
}
