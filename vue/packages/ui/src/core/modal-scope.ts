import { computed, getCurrentInstance, type MaybeRefOrGetter, shallowReactive, toValue, watch } from 'vue'
import { cycleTab, elementOf, focusFirstIn } from './focusable'
import { setLayerInert } from './layer-inert'
import { inDescendantLayer, type Layer, openLayer, ownsEscape } from './layers'
import { lockScroll } from './scroll-lock'

// Several modal scopes can be open at once (a gallery opened from inside a
// dialog, a second viewer over the first), so inertness is derived from the
// ordered list of open scopes rather than toggled by each one in turn: every
// body child is inert, except the portal root of the scope opened last - the one
// on top, which is the only one a pointer or an assistive technology may reach.
// A root the scopes below marked inert is lifted when it becomes the top and
// gets the mark back when a scope opens over it. Keep track of our own holds
// so the last scope can release them, including on nodes removed from body.
const blockedElements = new Set<HTMLElement>()
type ModalSession = {
  root: HTMLElement
  layer: Layer
  opener: HTMLElement | null
  openerScope?: ModalSession
}
const sessions = shallowReactive<ModalSession[]>([])

// Only the body-level panel itself can be exempt, never a page container that
// happens to contain a menu trigger or dialog. Layer ownership is checked below.
const portalPanel = '[data-menu-panel], [role="dialog"][aria-modal="true"]'
let portalObserver: MutationObserver | undefined

function setModalInert(element: HTMLElement, blocked: boolean) {
  if (blocked) {
    blockedElements.add(element)
    setLayerInert(element, 'modal', true)
  } else if (blockedElements.delete(element)) {
    setLayerInert(element, 'modal', false)
  }
}

function topSession() {
  return [...sessions].reverse().find(scope => scope.root.isConnected)
}

function blocks(top: ModalSession, element: HTMLElement) {
  return element !== top.root && !(element.matches(portalPanel) && inDescendantLayer(top.layer, element))
}

function applyModalInertness() {
  const top = topSession()
  if (top) {
    for (const element of Array.from(document.body.children)) {
      if (element instanceof HTMLElement) setModalInert(element, blocks(top, element))
    }
    // A menu or dialog may teleport to body after the modal is already open.
    // Only inspect new panels; don't infer ownership from their page container.
    if (!portalObserver) {
      portalObserver = new MutationObserver(records => {
        const current = topSession()
        if (!current) return
        for (const record of records) {
          for (const node of record.addedNodes) {
            if (node instanceof HTMLElement && node.parentElement === document.body && node.matches(portalPanel)) {
              setModalInert(node, blocks(current, node))
            }
          }
          for (const node of record.removedNodes) {
            if (node instanceof HTMLElement && node.parentElement !== document.body) setModalInert(node, false)
          }
        }
      })
      portalObserver.observe(document.body, { childList: true })
    }
  } else {
    portalObserver?.disconnect()
    portalObserver = undefined
  }
  for (const element of blockedElements) {
    if (!top || element.parentElement !== document.body) setModalInert(element, false)
  }
}

/**
 * A teleported root owns sibling inertness, scroll locking, the focus trap and
 * focus restore until its open state ends. Port of `useModalScope`. `root` is
 * the element teleported to `<body>`, `panel` the dialog inside it; the scope
 * starts once both exist. `onClose` runs on Escape while this is the innermost
 * open layer.
 */
export function useModalScope(
  open: MaybeRefOrGetter<boolean>,
  root: MaybeRefOrGetter<unknown>,
  panel: MaybeRefOrGetter<unknown>,
  onClose: () => void,
) {
  // Which component owns the scope: a layer opened by a descendant of this
  // dialog belongs above it, even when it registers first.
  const owner = getCurrentInstance()
  // A closing viewer can still paint during its exit. While another session is
  // open, an unregistered root belongs below even the first open backdrop.
  const depth = computed(() => sessions.length
    ? sessions.findIndex(scope => scope.root === elementOf(toValue(root)))
    : 0)
  // Separate sources, so the scope restarts only when one of them really changes.
  watch([() => Boolean(toValue(open)), () => elementOf(toValue(root)), () => elementOf(toValue(panel))], ([isOpen, rootElement, panelElement], _, onCleanup) => {
    if (!isOpen || !rootElement || !panelElement) return
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const layer: Layer = { contains: target => rootElement.contains(target), traps: true, modalRoot: rootElement, owner }
    const session: ModalSession = {
      root: rootElement, layer, opener,
      openerScope: opener ? [...sessions].reverse().find(scope =>
        scope.root.contains(opener) || inDescendantLayer(scope.layer, opener)) : undefined,
    }
    const closeLayer = openLayer(layer)
    sessions.push(session)
    applyModalInertness()
    const unlockScroll = lockScroll()
    focusFirstIn(panelElement)
    const onFocus = (event: FocusEvent) => {
      const target = event.target
      if (!(target instanceof Node) || rootElement.inert) return
      if (panelElement.contains(target)) return
      if (inDescendantLayer(layer, target)) return
      focusFirstIn(panelElement)
    }
    const onKey = (event: KeyboardEvent) => {
      if (rootElement.inert) return
      if (event.key === 'Escape') {
        if (!ownsEscape(layer, event)) return
        event.preventDefault()
        event.stopPropagation()
        onClose()
        return
      }
      const active = document.activeElement
      if (event.defaultPrevented || (active && inDescendantLayer(layer, active))) return
      cycleTab(event, panelElement)
    }
    document.addEventListener('focusin', onFocus)
    document.addEventListener('keydown', onKey)
    onCleanup(() => {
      document.removeEventListener('focusin', onFocus)
      document.removeEventListener('keydown', onKey)
      closeLayer()
      const wasTop = sessions.at(-1) === session
      sessions.splice(sessions.indexOf(session), 1)
      // A child can outlive its opener's entire dialog, including the exit
      // animation. Hand it our return target before that DOM becomes stale.
      for (const child of sessions) {
        if (child.openerScope !== session) continue
        child.opener = session.opener
        child.openerScope = session.openerScope
      }
      applyModalInertness()
      unlockScroll()
      if (wasTop && session.opener?.isConnected && !session.opener.closest('[inert]')) {
        session.opener.focus({ preventScroll: true })
      }
    })
  }, { immediate: true, flush: 'post' })
  return depth
}
