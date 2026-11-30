/**
 * Every open overlay on the page, innermost last: focus traps, modal scopes
 * and dismissable menus all register here. Overlays have no shared z-order to
 * consult, and a menu inside a drawer teleports out of it, so this stack is how
 * they agree on who answers Escape and where focus may go. Port of `lib/layers.ts`.
 */

/** Just enough of a Vue component instance to walk up its parent chain. */
interface InstanceNode {
  parent?: InstanceNode | null
}

export interface Layer {
  /** Whether `target` belongs to this layer (its panel, portals, trigger). */
  contains: (target: Node) => boolean
  /** True for focus traps and modal scopes, which pull stray focus back. */
  traps?: boolean
  /** Body portal of an isolating modal. Only its own child layers may handle keys above it. */
  modalRoot?: HTMLElement
  /** False for a layer that ignores Escape, so the key reaches the one below. */
  escape?: boolean
  /**
   * The component instance that opened the layer, when one did. Dismiss uses it
   * to tell an overlay opened by a component inside another one (a menu inside a
   * popover) from an unrelated overlay that just happens to open later (a
   * tooltip beside the popover). Optional: traps and modal scopes have no owner.
   */
  owner?: InstanceNode | null
}

const stack: Layer[] = []
// The innermost layer when each Escape began, read before any handler runs,
// so a layer that closes itself mid-event can't hand the key to the one below.
const escapeOwners = new WeakMap<Event, Layer | undefined>()
let listening = false

function activeModal() {
  for (let index = stack.length - 1; index >= 0; index--) {
    const layer = stack[index]
    if (layer?.modalRoot?.isConnected && !layer.modalRoot.inert) return layer
  }
  return null
}

/** An unrelated layer can register after a modal without gaining keyboard control. */
export function acceptsModalInput(layer: Layer, modal = activeModal()) {
  return !modal || layer === modal || descendsFrom(layer.owner, modal.owner)
}

function innermostEscapeLayer() {
  const modal = activeModal()
  return [...stack].reverse().find(layer => layer.escape !== false && acceptsModalInput(layer, modal))
}

function recordEscapeOwner(event: KeyboardEvent) {
  if (event.key === 'Escape') escapeOwners.set(event, innermostEscapeLayer())
}

/** Registers an open layer. Call the returned function when it closes. */
export function openLayer(layer: Layer) {
  if (!listening) {
    document.addEventListener('keydown', recordEscapeOwner, true)
    listening = true
  }
  // A child overlay can reach the stack before the overlay that owns it: a
  // drawer's slot mounts (and a `defaultOpen` menu in it opens) while the
  // drawer renders, and the drawer's trap registers after that render. A new
  // layer with one of its own descendants already open belongs below it, so
  // it goes in front of the first such layer; otherwise it is the newest and
  // goes on top.
  const index = stack.findIndex(above => descendsFrom(above.owner, layer.owner))
  if (index === -1) stack.push(layer)
  else stack.splice(index, 0, layer)
  return () => {
    const index = stack.indexOf(layer)
    if (index !== -1) stack.splice(index, 1)
    // Nothing is open any more: stop listening until the next layer opens, so a
    // page that used one overlay once keeps no document listener for the rest of
    // its life.
    if (stack.length === 0 && listening) {
      document.removeEventListener('keydown', recordEscapeOwner, true)
      listening = false
    }
  }
}

/** Whether this Escape is `layer`'s to answer: it was innermost when the key went down. */
export function ownsEscape(layer: Layer, event: KeyboardEvent) {
  if (event.defaultPrevented) return false
  const owner = escapeOwners.has(event) ? escapeOwners.get(event) : innermostEscapeLayer()
  return owner === layer
}

/** Whether `target` sits in a layer opened on top of `layer`. */
export function inLayerAbove(layer: Layer, target: Node) {
  const index = stack.indexOf(layer)
  const modal = activeModal()
  return stack.slice(index + 1).some(above => acceptsModalInput(above, modal) && above.contains(target))
}

/**
 * Whether `target` sits in a layer opened above `layer` by one of its own
 * descendants: a menu teleported out of a popover, a tooltip on a dialog row.
 * The two overlays are one piece of UI, so the press belongs to it and is not
 * an outside press for the layer below.
 *
 * This is a deliberate Vue-side difference, not the upstream rule. Upstream's
 * `lib/hooks/use-dismiss.ts` dismisses on any outside pointerdown at all - it has
 * neither an `inLayerAbove` test nor a subtree one; `inOtherLayer` there only
 * decides whether a `consume` overlay swallows the click. Here the same test also
 * keeps `focusOutside` from dismissing on focus that moved into a nested overlay,
 * which upstream does not do.
 *
 * Containment alone is not enough. The tooltip over a page button beside an open
 * popover also contains that button (its anchor), yet pressing it must still
 * close the popover, so the layer above has to belong to this layer's own
 * component subtree.
 */
export function inDescendantLayer(layer: Layer, target: Node) {
  const index = stack.indexOf(layer)
  if (index === -1) return false
  for (let position = index + 1; position < stack.length; position++) {
    const above = stack[position]!
    if (above.contains(target) && descendsFrom(above.owner, layer.owner)) return true
  }
  return false
}

/** Whether `instance` sits inside `ancestor`'s component tree. */
function descendsFrom(instance: InstanceNode | null | undefined, ancestor: InstanceNode | null | undefined) {
  if (!instance || !ancestor) return false
  for (let node = instance.parent; node; node = node.parent) {
    if (node === ancestor) return true
  }
  return false
}

/** Whether a focus trap is open on top of `layer`; stray focus is that one's to pull back. */
export function trapAbove(layer: Layer) {
  const index = stack.indexOf(layer)
  const modal = activeModal()
  return stack.slice(index + 1).some(above => above.traps && acceptsModalInput(above, modal))
}

/**
 * Whether `target` belongs to any open layer other than `layer`. Pass
 * `traps: false` to count only dismissable overlays, not the traps under them.
 */
export function inOtherLayer(layer: Layer, target: Node, { traps = true } = {}) {
  return stack.some(other => other !== layer && (traps || !other.traps) && other.contains(target))
}
