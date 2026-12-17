<script setup lang="ts">
import { motion, usePresence } from 'motion-v'
import { computed, inject, onBeforeUnmount, onMounted, provide, shallowRef, useId, watch } from 'vue'
import { setLayerInert } from '../../core/layer-inert'
import { easeOut } from '../../core/motion'
import {
  levelKey, place, useMenuLayout, useRoot,
  type Align, type FocusTarget, type LevelContext, type Placement, type Side,
} from './menu-shared'
import { enabledItems, useMenuNavigation } from './use-menu-navigation'
import './menu.css'

// One open panel, shared by the menu and its submenus. Port of `MenuPanel` in
// `components/motion/dropdown-menu/menu-panel.tsx`: placement held once
// measured, springs out of its trigger, answers keys for its own rows only.
defineOptions({ inheritAttrs: false })
const props = defineProps<{
  id: string
  anchor: HTMLElement | null
  side: Side
  align: Align
  sideOffset: number
  focus: FocusTarget
  /** Show without animating; the AnimatePresence around it carries the same flag to the exit. */
  instant: boolean
  labelledBy: string
  /** Handles a key before the shared navigation; returns true when it did. */
  keyHook?: (event: KeyboardEvent) => boolean
}>()
const emit = defineEmits<{ close: []; pointerEnter: [] }>()

const root = useRoot('DropdownMenuContent')
const parent = inject(levelKey, null)
const levelId = useId()
const panelEl = shallowRef<HTMLElement | null>(null)
const activeId = shallowRef<string | null>(null)
const glide = shallowRef(true)
const openSub = shallowRef<string | null>(null)
const subFocus = shallowRef<FocusTarget>('none')
const subInstant = shallowRef(false)
const present = shallowRef(true)
const grace: LevelContext['grace'] = { current: null }
const navigate = useMenuNavigation()

// Vue clears the template ref when the panel unmounts, before its exit has played.
let leaving: HTMLElement | null = null
function setPanel(node: unknown) {
  const el = (node as { $el?: HTMLElement } | null)?.$el ?? (node as HTMLElement | null)
  panelEl.value = el instanceof HTMLElement ? el : null
  if (panelEl.value) leaving = panelEl.value
}

// Interaction releases in the same commit that starts the exit while the
// visual exit keeps playing (`PresenceGate`): the retained subtree is not
// re-rendered, so the gate is patched straight onto the leaving element.
usePresence({
  element: () => panelEl.value ?? leaving,
  onExit() {
    present.value = false
    const el = panelEl.value ?? leaving
    if (el) {
      setLayerInert(el, 'exit', true)
      el.style.pointerEvents = 'none'
    }
  },
  onEnter() {
    present.value = true
    const el = panelEl.value ?? leaving
    if (el) {
      setLayerInert(el, 'exit', false)
      el.style.pointerEvents = ''
    }
  },
})

const { layout } = useMenuLayout(() => props.anchor, panelEl)
// Held once placed: an exiting panel stays where it was, even if the trigger
// scrolls away under it.
const placement = shallowRef<Placement | null>(null)
watch([layout, present, () => props.side, () => props.align, () => props.sideOffset], () => {
  const measured = layout.value
  if (!measured || !present.value) return
  // A submenu measures its gap from the parent panel's edge, not from the row
  // inside it, so the two panels never touch.
  const edge = parent?.panelEl.value?.getBoundingClientRect()
  const anchor = edge ? { ...measured.trigger, left: edge.left, width: edge.width } : measured.trigger
  placement.value = place(anchor, measured.content, props.side, props.align, props.sideOffset)
}, { immediate: true })

function setOpenSub(next: string | null, focus: FocusTarget = 'none', now = focus !== 'none') {
  subFocus.value = focus
  subInstant.value = now
  openSub.value = next
}

// Waits for the first placement: the panel is `visibility: hidden` until then,
// and the browser will not focus anything inside it.
function focusIn() {
  const panel = panelEl.value
  if (!placement.value || !present.value || !panel || props.focus === 'none') return
  if (props.focus === 'panel') { panel.focus({ preventScroll: true }); return }
  const items = enabledItems(panel)
  const item = props.focus === 'last' ? items[items.length - 1] : items[0]
  item?.focus({ preventScroll: true })
  // preventScroll keeps the page still while the panel animates in; scroll only the panel so a last row below its fold is in view.
  item?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}
watch([() => placement.value !== null, present, () => props.focus], focusIn, { flush: 'post' })
onMounted(focusIn)

// A row that keeps the menu open can unmount while focused (a "load more" row swapped for a spinner).
// Focus then drops to the body, where the panel's keys can't hear it, so pull it back into the panel.
let lastFocused: HTMLElement | null = null
watch([() => placement.value !== null, present, panelEl], ([placed, isPresent, panel], _previous, onCleanup) => {
  if (!placed || !isPresent || !panel) return
  const observer = new MutationObserver(() => {
    const last = lastFocused
    const active = document.activeElement
    if (!last || last.isConnected || (active && active !== document.body)) return
    lastFocused = null
    panel.focus({ preventScroll: true })
  })
  observer.observe(panel, { childList: true, subtree: true })
  onCleanup(() => observer.disconnect())
}, { flush: 'post', immediate: true })
onBeforeUnmount(() => { lastFocused = null })

function onFocusin(event: FocusEvent) {
  const target = event.target as HTMLElement
  const panel = panelEl.value
  // Only this panel's own rows: a submenu's panel tracks its own.
  if (panel && target.closest('[data-menu-panel]') === panel) lastFocused = target
  if (target === event.currentTarget) activeId.value = null
}

function onKeydown(event: KeyboardEvent) {
  // Each panel answers only for its own rows.
  const panel = panelEl.value
  const target = event.target as HTMLElement
  if (!panel || target.closest('[data-menu-panel]') !== panel) return
  // Set before the key moves focus, so the highlight it lands on jumps.
  glide.value = false
  if (props.keyHook?.(event)) return
  if (event.key === 'Tab') { event.preventDefault(); emit('close'); return }
  navigate(event, panel)
}

provide(levelKey, {
  levelId, present, panelEl, activeId, glide, openSub, subFocus, subInstant, grace, setOpenSub,
  setActiveId(id) { activeId.value = id },
})

// The panel starts tucked toward its trigger and springs out of it.
const OPEN_SCALE = 0.94
const OPEN_TRAVEL = 6
const EXIT = { duration: 0.12, ease: easeOut }
const OPEN = { duration: 0.2, ease: easeOut }
const INSTANT = { duration: 0 }
const used = computed(() => placement.value?.side ?? props.side)
function travel(distance: number) {
  const toward = used.value === 'top' || used.value === 'left' ? 1 : -1
  return used.value === 'top' || used.value === 'bottom' ? { y: distance * toward } : { x: distance * toward }
}
// `custom` is the instant flag. An exiting panel reads it from its
// AnimatePresence, so Escape removes the menu at once even though the leaving
// subtree is never rendered again.
const variants = computed(() => root.reduce.value
  ? {
      hidden: { opacity: 0 },
      shown: (now = false) => ({ opacity: 1, transition: now ? INSTANT : { duration: 0.15, ease: easeOut } }),
      gone: (now = false) => ({ opacity: 0, transition: now ? INSTANT : EXIT }),
    }
  : {
      hidden: { opacity: 0, scale: OPEN_SCALE, ...travel(OPEN_TRAVEL) },
      shown: (now = false) => ({
        opacity: 1, scale: 1, x: 0, y: 0,
        transition: now ? INSTANT : { ...OPEN, opacity: { duration: 0.12, ease: easeOut } },
      }),
      gone: (now = false) => ({ opacity: 0, scale: 0.97, ...travel(OPEN_TRAVEL / 2), transition: now ? INSTANT : EXIT }),
    })
const style = computed(() => ({
  left: `${placement.value?.left ?? 0}px`,
  top: `${placement.value?.top ?? 0}px`,
  transformOrigin: placement.value?.origin,
  maxHeight: placement.value ? `${placement.value.maxHeight}px` : undefined,
  visibility: placement.value ? undefined : 'hidden',
}))

function onPointermove(event: PointerEvent) {
  if (event.pointerType !== 'touch') glide.value = true
}
function onPointerleave(event: PointerEvent) {
  // Leaving the panel drops the highlight, unless the row it sits on owns the
  // open submenu the pointer is heading into.
  if (event.pointerType === 'touch' || openSub.value) return
  const panel = panelEl.value
  if (panel?.contains(document.activeElement)) panel.focus({ preventScroll: true })
}
</script>

<template>
  <motion.div
    v-bind="$attrs" :ref="setPanel" :id="id" role="menu" :aria-labelledby="labelledBy" aria-orientation="vertical" tabindex="-1"
    data-menu-panel="" :data-menu-root="root.menuId" :data-level="levelId" :data-side="placement?.side ?? side" :data-sub="parent ? '' : undefined"
    class="be-menu-panel" :custom="instant" :variants="variants" initial="hidden" animate="shown" exit="gone" :style="style"
    @keydown="onKeydown" @focusin="onFocusin"
    @pointermove="onPointermove" @pointerenter="emit('pointerEnter')" @pointerleave="onPointerleave"
  >
    <slot />
  </motion.div>
</template>