<script setup lang="ts">
import { AnimatePresence, motion } from 'motion-v'
import { useReducedMotion } from '../core/reduced-motion'
import { computed, onBeforeUnmount, onMounted, shallowRef, useId, useTemplateRef, watch, type Component } from 'vue'
import { useFocusTrap } from '../core/focus-trap'
import { easeOut } from '../core/motion'
import { useScrollLock } from '../core/scroll-lock'
import PresenceGate from '../layout/PresenceGate.vue'
import { useOpenState } from '../primitives/state'
import { RECENT_KEY, readRecent, writeRecent } from './command-recent'
import { searchCommands } from './command-search'
import { commandPaletteMessages } from './messages'
import { useFixedVirtualList } from './virtual-list'

export type SearchItem = {
  /** Unique key for the command, also stored in the recent list. */
  id: string
  label?: string
  /** Alias of `label`, kept for older call sites. */
  title?: string
  group?: string
  hint?: string
  description?: string
  keywords?: string[]
  /** A component rendered as the row's leading icon (or use the `icon` slot). */
  icon?: Component
  badge?: string
  disabled?: boolean
  onSelect?: () => void
}

const props = withDefaults(defineProps<{
  items: SearchItem[]
  open?: boolean
  defaultOpen?: boolean
  /** Opens with Cmd/Ctrl + this key. Default: "k" */
  shortcut?: string
  placeholder?: string
  emptyMessage?: string
  /** Renders the morphing-search trigger copy; set by `MorphingSearch`. */
  morph?: boolean
  iconOnly?: boolean
  /** Hide the built-in trigger button when the palette is opened from elsewhere. */
  noTrigger?: boolean
  /** Override any built-in string. `results` names items without a `group`. */
  labels?: Partial<typeof commandPaletteMessages>
  /**
   * Remember the commands people pick and list them first, under "Recent", while the search is empty.
   * Saved in localStorage; pass a string to choose the storage key. Default: off
   */
  recent?: boolean | string
  /** How many recent commands to keep. Default: 5 */
  recentLimit?: number
  /** Classes for the dialog panel. */
  className?: string
}>(), { open: undefined, defaultOpen: false, shortcut: 'k', recent: false, recentLimit: 5 })

const emit = defineEmits<{
  'update:open': [value: boolean]
  openChange: [value: boolean]
  queryChange: [value: string]
  select: [item: SearchItem]
}>()

defineSlots<{
  trigger?(): unknown
  item?(props: { item: SearchItem }): unknown
  icon?(props: { item: SearchItem }): unknown
  badge?(props: { item: SearchItem }): unknown
}>()

// Opened by a shortcut many times a day, so it must read as instant: a short fade and drop, no
// scale, and an exit that mirrors it a little faster.
const PANEL_IN = { duration: 0.18, ease: easeOut } as const
const PANEL_OUT = { duration: 0.14, ease: easeOut } as const
const DROP_PX = 8
// The active row's tint follows arrow keys; a short tween keeps it on the row without lag or overshoot.
const HIGHLIGHT = { duration: 0.15, ease: easeOut } as const

// Fixed sizes the list height is computed from; keep in step with the styles below
// (list padding, group label with a 16px line plus bottom padding, the gap between groups, 36px rows).
const LIST_PAD = 16
const GROUP_LABEL = 26
const GROUP_GAP = 8
const ROW = 36
// Room for the empty state when nothing matches a short list.
const LIST_MIN = 160
// The list's tallest size (22rem); it may be shorter on short screens.
const LIST_MAX = 352

type Entry =
  | { kind: 'label'; key: string; group: string; size: number }
  | { kind: 'row'; key: string; item: SearchItem; index: number; size: number }

const t = computed(() => ({ ...commandPaletteMessages, ...props.labels }))
const { open, setOpen } = useOpenState(() => props.open, props.defaultOpen, next => { emit('update:open', next); emit('openChange', next) })
const reduce = useReducedMotion()
const uid = useId()

const query = shallowRef('')
const mounted = shallowRef(false)
const canTouch = shallowRef(false)
const input = useTemplateRef<HTMLInputElement>('input')
const list = useTemplateRef<HTMLElement>('list')
const panel = useTemplateRef<unknown>('panel')

const labelOf = (item: SearchItem) => item.label ?? item.title ?? ''
const placeholder = computed(() => props.placeholder ?? (props.morph ? 'Search' : t.value.placeholder))
const emptyMessage = computed(() => props.emptyMessage ?? t.value.empty)

const searchable = computed(() => props.items.map(item => ({ item, label: labelOf(item), group: item.group, keywords: [item.description ?? '', ...(item.keywords ?? [])].filter(Boolean) })))
const filtered = computed(() => searchCommands(searchable.value, query.value).map(entry => entry.item))
// Reserve the icon column only when at least one item brings an icon.
const hasIcons = computed(() => props.items.some(item => item.icon))

/* ---- recent commands ------------------------------------------------------ */
const recentKey = computed(() => (props.recent ? (typeof props.recent === 'string' ? props.recent : RECENT_KEY) : null))
// A palette rendered already open has no opening transition to catch, so the first state reads
// storage too. On the server there is no storage and this finds nothing.
const recentIds = shallowRef<string[]>(open.value && recentKey.value ? readRecent(recentKey.value) : [])
// Recent ids that still name an item, newest first. Ids of commands that have since gone are
// dropped rather than shown as blanks.
const recentItems = computed(() => recentIds.value
  .map(id => props.items.find(item => item.id === id))
  .filter((item): item is SearchItem => Boolean(item))
  .slice(0, props.recentLimit))
// Recents show only while the search is empty; typing searches everything.
const showRecent = computed(() => recentItems.value.length > 0 && query.value.trim() === '')

// The list is as tall as the unfiltered items need (rows and group labels have fixed heights),
// capped, and keeps that height while results filter, so the panel never jumps as you type and a
// short list leaves no void. Recents move rows into their own group, so they add one label.
const visibleHeight = computed(() => {
  const groups = new Set(props.items.map(item => item.group ?? '')).size + (recentItems.value.length ? 1 : 0)
  const height = LIST_PAD + groups * GROUP_LABEL + Math.max(0, groups - 1) * GROUP_GAP + props.items.length * ROW
  return Math.min(Math.max(height, LIST_MIN), LIST_MAX)
})

// Grouping reorders the list, so the rendered order is not the filtered order whenever two groups
// interleave. Everything that has to agree on "which row" (the highlight, the ids, Enter, the
// scroll) reads this one array.
const grouped = computed(() => {
  const map = new Map<string, SearchItem[]>()
  // A recent command is listed once, at the top, not again in its group.
  const listed = new Set(showRecent.value ? recentItems.value : [])
  for (const item of filtered.value) {
    if (listed.has(item)) continue
    const group = item.group ?? t.value.results
    const bucket = map.get(group) ?? []
    bucket.push(item)
    map.set(group, bucket)
  }
  const groups = Array.from(map.entries())
  return showRecent.value ? [[t.value.recent, recentItems.value] as [string, SearchItem[]], ...groups] : groups
})
const rows = computed(() => grouped.value.flatMap(([, entries]) => entries))

/* ---- row cursor ----------------------------------------------------------- */
// The highlighted row is resolved during render, from the row's identity and the
// query it was placed under: never from a position, never in an effect.
type RowCursor = { id: string; query: string }
const cursor = shallowRef<RowCursor | null>(null)
function indexOfCursor(current: RowCursor | null) {
  if (current === null || current.query !== query.value) return -1
  return rows.value.findIndex(row => row.id === current.id)
}
const cursorRow = computed(() => indexOfCursor(cursor.value))
const active = computed(() => (cursorRow.value < 0 ? 0 : cursorRow.value))
// A cursor whose row has left the list is cleared, so rows that come back
// cannot revive a highlight the user has stopped aiming at.
watch(cursorRow, row => { if (cursor.value !== null && row < 0) cursor.value = null }, { flush: 'sync' })
function moveTo(id: string | null) {
  cursor.value = id === null ? null : { id, query: query.value }
}
function moveActive(direction: 1 | -1) {
  const last = rows.value.length - 1
  if (last < 0) return
  const at = Math.max(indexOfCursor(cursor.value), 0)
  const next = Math.min(Math.max(at + direction, 0), last)
  cursor.value = { id: rows.value[next]!.id, query: query.value }
}

/* ---- the virtualized list ------------------------------------------------- */
// Group labels and rows become one flat list of fixed heights, and only the slice in view (plus a
// little overscan) is drawn. Opening or typing over hundreds of commands then renders a dozen rows,
// not all of them. `rows` stays whole, so the cursor, Enter and the ids still see every result.
const entries = computed(() => {
  const out: Entry[] = []
  let index = 0
  grouped.value.forEach(([group, items], groupIndex) => {
    out.push({ kind: 'label', key: `group:${group}`, group, size: GROUP_LABEL + (groupIndex > 0 ? GROUP_GAP : 0) })
    for (const item of items) out.push({ kind: 'row', key: item.id, item, index: index++, size: ROW })
  })
  return out
})
// Entry index of each row, so the cursor can scroll its row into view.
const rowEntry = computed(() => entries.value.flatMap((entry, i) => (entry.kind === 'row' ? [i] : [])))
const virtual = useFixedVirtualList({
  sizes: () => entries.value.map(entry => entry.size),
  scroller: list,
  fallbackHeight: visibleHeight,
  padding: LIST_PAD / 2,
  overscan: 6,
})
const drawn = computed(() => virtual.entries.value.flatMap(slot => {
  const entry = entries.value[slot.index]
  return entry ? [{ entry, style: { height: `${slot.size}px`, transform: `translateY(${slot.start}px)` } }] : []
}))
// Rows drawn right now. The field names the active row only when it is one of them, so the
// reference never points at a missing element.
const drawnRows = computed(() => new Set(drawn.value.flatMap(({ entry }) => (entry.kind === 'row' ? [entry.index] : []))))

// Keep the cursor's row in view. Its row may not be drawn yet, so this scrolls by index rather than
// to an element. The first row also brings its group label along, which is where a new query
// lands: the cursor returns to it and `rowEntry` changes, so this runs for every query.
watch([active, open, () => rows.value.length, rowEntry], () => {
  if (!open.value || rows.value.length === 0) return
  if (active.value === 0) virtual.scrollToOffset(0)
  else {
    const entry = rowEntry.value[active.value]
    if (entry !== undefined) virtual.scrollToIndex(entry)
  }
}, { flush: 'post' })

// Opening starts a fresh session: an empty query, the highlight back at the top, and recents re-read
// from storage.
watch(open, isOpen => {
  if (!isOpen) return
  query.value = ''
  moveTo(null)
  if (recentKey.value) recentIds.value = readRecent(recentKey.value)
}, { flush: 'sync' })
watch(query, value => emit('queryChange', value))

/* ---- shortcut, scroll lock, focus ---------------------------------------- */
function onWindowKey(event: KeyboardEvent) {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === props.shortcut.toLowerCase()) {
    event.preventDefault()
    setOpen(!open.value)
  }
}

let stopMedia: (() => void) | undefined
onMounted(() => {
  mounted.value = true
  window.addEventListener('keydown', onWindowKey)
  const media = window.matchMedia?.('(any-pointer: coarse)')
  const update = () => { canTouch.value = Boolean(media?.matches) || navigator.maxTouchPoints > 0 }
  update()
  media?.addEventListener?.('change', update)
  stopMedia = () => media?.removeEventListener?.('change', update)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onWindowKey)
  stopMedia?.()
})

// A modal dialog: Tab stays inside, Escape closes while it is the innermost open layer, and focus
// goes back to whatever opened it (its own trigger, or an external button when `noTrigger` is used).
useFocusTrap(() => open.value && mounted.value, panel, { onEscape: () => setOpen(false) })
useScrollLock(() => open.value)
watch(open, (isOpen, _previous, onCleanup) => {
  // `defaultOpen` makes this run during a server render, where there is no frame to wait for.
  if (!isOpen || typeof window === 'undefined') return
  const frame = requestAnimationFrame(() => input.value?.focus())
  onCleanup(() => cancelAnimationFrame(frame))
}, { immediate: true, flush: 'post' })

function select(item: SearchItem | undefined) {
  if (!item || item.disabled) return
  if (recentKey.value) {
    const next = [item.id, ...readRecent(recentKey.value).filter(id => id !== item.id)].slice(0, props.recentLimit)
    writeRecent(recentKey.value, next)
    recentIds.value = next
  }
  item.onSelect?.()
  emit('select', item)
  setOpen(false)
}

function clearRecent() {
  if (recentKey.value) writeRecent(recentKey.value, [])
  recentIds.value = []
  // The button goes away with the recents; keep focus in the palette.
  input.value?.focus()
}

function onKeyDown(event: KeyboardEvent) {
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    moveActive(1)
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    moveActive(-1)
  } else if (event.key === 'Enter') {
    if (event.isComposing || event.keyCode === 229) return
    // Enter on a focused button (a row, Clear recent) presses that button.
    if (event.target !== input.value) return
    event.preventDefault()
    select(rows.value[active.value])
  }
}
</script>

<template>
  <div v-if="!noTrigger" class="be-block">
    <button type="button" class="be-block-button" :aria-label="morph ? 'Open search' : 'Open command palette'" aria-haspopup="dialog" @click="setOpen(true)">
      <slot name="trigger">⌕ <span v-if="!iconOnly">{{ morph ? 'Search' : 'Open command palette' }}</span> <kbd v-if="!iconOnly">⌘ {{ shortcut.toUpperCase() }}</kbd></slot>
    </button>
  </div>

  <!-- Portaled to <body> so ancestors with transforms, filters, or fixed
       positioning can't trap the overlay in their stacking context, and mounted
       only while open. The chrome is two fixed siblings: the backdrop spans the
       viewport edges and carries the scrim colour, and the layer positioning
       the panel is inset off every edge. Both hang off `PresenceGate`. -->
  <Teleport v-if="mounted" to="body">
    <AnimatePresence :initial="false">
      <PresenceGate v-if="open" key="backdrop" v-slot="{ gate }">
        <!-- A plain dim, no full-viewport blur: it keeps the page legible behind the panel and costs
             nothing to paint on mobile. -->
        <motion.button type="button" class="be-cp-backdrop" :aria-label="t.close"
          :initial="{ opacity: 0 }" :animate="{ opacity: 1 }" :exit="{ opacity: 0, transition: PANEL_OUT }"
          :transition="PANEL_IN" :inert="gate.inert" :style="gate.style" @click="setOpen(false)" />
      </PresenceGate>

      <PresenceGate v-if="open" key="panel-layer" v-slot="{ isPresent, gate }">
        <!-- The layer itself never takes pointer events, so it carries `inert` alone. -->
        <div class="be-cp-layer" :inert="!isPresent">
          <motion.div ref="panel" tabindex="-1" role="dialog" aria-modal="true" :aria-label="morph ? 'Search' : t.dialog" class="be-cp-panel" :class="className"
            :initial="{ opacity: 0, y: reduce ? 0 : -DROP_PX }" :animate="{ opacity: 1, y: 0 }"
            :exit="{ opacity: 0, y: reduce ? 0 : -DROP_PX, transition: PANEL_OUT }"
            :transition="PANEL_IN" :inert="gate.inert" :style="gate.style" @keydown="onKeyDown">
            <div class="be-cp-header">
              <svg class="be-cp-search" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
              <input ref="input" v-model="query" class="be-cp-input" :class="{ 'is-touch': canTouch }" :placeholder="placeholder" role="combobox"
                aria-expanded="true" :aria-controls="`${uid}-list`" :aria-activedescendant="drawnRows.has(active) ? `${uid}-opt-${active}` : undefined"
                aria-autocomplete="list" :aria-label="morph ? 'Search' : t.dialog">
            </div>
            <!-- Vertical padding lives in the virtual list, so its offsets match the scroll position. -->
            <div :id="`${uid}-list`" ref="list" role="listbox" :aria-label="t.list" class="be-cp-list" :style="{ height: `min(${visibleHeight}px, 55vh)` }">
              <div v-if="rows.length === 0" class="be-cp-empty">
                <span aria-hidden="true" class="be-cp-empty-icon">
                  <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
                </span>
                {{ emptyMessage }}
              </div>
              <div v-else class="be-cp-track" :style="{ height: `${virtual.totalSize.value}px` }">
                <template v-for="slot in drawn" :key="slot.entry.key">
                  <div v-if="slot.entry.kind === 'label'" aria-hidden="true" class="be-cp-group-label" :style="slot.style">{{ slot.entry.group }}</div>
                  <button v-else :id="`${uid}-opt-${slot.entry.index}`" type="button" role="option"
                    class="be-cp-row" :class="{ 'is-active': slot.entry.index === active }" :aria-selected="slot.entry.index === active"
                    :aria-disabled="slot.entry.item.disabled || undefined" :aria-setsize="rows.length" :aria-posinset="slot.entry.index + 1"
                    :data-index="slot.entry.index" :style="slot.style" @mouseenter="moveTo(slot.entry.item.id)" @click="select(slot.entry.item)">
                    <!-- One namespace per query: the highlight glides between rows while you arrow
                         through them, but never flies across a list that just re-filtered under it. -->
                    <motion.span v-if="slot.entry.index === active" :layout-id="`${uid}-active-${query}`" class="be-cp-active"
                      :transition="reduce ? { duration: 0 } : HIGHLIGHT" />
                    <slot name="item" :item="slot.entry.item">
                      <span v-if="slot.entry.item.icon || $slots.icon" class="be-cp-icon" aria-hidden="true">
                        <slot name="icon" :item="slot.entry.item"><component :is="slot.entry.item.icon" /></slot>
                      </span>
                      <span v-else-if="hasIcons" class="be-cp-icon" aria-hidden="true" />
                      <span class="be-cp-label">{{ labelOf(slot.entry.item) }}</span>
                      <span v-if="slot.entry.item.badge || $slots.badge" class="be-cp-badge"><slot name="badge" :item="slot.entry.item">{{ slot.entry.item.badge }}</slot></span>
                      <kbd v-if="slot.entry.item.hint" class="be-cp-key be-cp-hint">{{ slot.entry.item.hint }}</kbd>
                    </slot>
                  </button>
                </template>
              </div>
            </div>
            <!-- Key hints for keyboards, and Clear recent. The button sits here rather than in the
                 list, which may only hold options. It stays while you type, so the footer never
                 comes and goes under a touch keyboard. -->
            <div v-if="!(canTouch && recentItems.length === 0)" class="be-cp-footer">
              <template v-if="!canTouch">
                <span aria-hidden="true" class="be-cp-hints"><kbd class="be-cp-key">↑</kbd><kbd class="be-cp-key">↓</kbd>{{ t.navigate }}</span>
                <span aria-hidden="true" class="be-cp-hints"><kbd class="be-cp-key">↵</kbd>{{ t.select }}</span>
              </template>
              <span class="be-cp-footer-end">
                <button v-if="recentItems.length" type="button" class="be-cp-clear" @click="clearRecent">{{ t.clearRecent }}</button>
                <span v-if="!canTouch" aria-hidden="true" class="be-cp-hints"><kbd class="be-cp-key">Esc</kbd>{{ t.dismiss }}</span>
              </span>
            </div>
          </motion.div>
        </div>
      </PresenceGate>
    </AnimatePresence>
  </Teleport>
</template>

<style scoped>
.be-cp-backdrop { pointer-events: auto; position: fixed; inset: 0; z-index: 100; display: block; margin: 0; padding: 0; border: 0; cursor: default; background: rgb(0 0 0 / .25); }
:global(.dark .be-cp-backdrop) { background: rgb(0 0 0 / .5); }
.be-cp-layer { pointer-events: none; position: fixed; inset: 18vh 1rem 1rem; z-index: 100; display: flex; align-items: flex-start; justify-content: center; }
.be-cp-panel { pointer-events: auto; box-sizing: border-box; display: flex; flex-direction: column; width: 100%; max-width: 36rem; overflow: hidden; border: 1px solid var(--beui-border); border-radius: 1rem; background: var(--beui-background); color: var(--beui-foreground); box-shadow: 0 16px 48px -12px rgb(0 0 0 / .25); outline: none; font-size: 1rem; line-height: 1.5; }
.be-cp-header { display: flex; align-items: center; gap: .75rem; padding-inline: 1rem; border-bottom: 1px solid var(--beui-border); }
.be-cp-search { color: var(--beui-muted-foreground); width: 1rem; height: 1rem; flex: none; fill: none; stroke: var(--beui-muted-foreground); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.be-cp-input { box-sizing: border-box; height: 3rem; min-width: 0; flex: 1 1 0%; margin: 0; padding: 0; border: 0; background: transparent; color: var(--beui-foreground); font: inherit; font-size: .875rem; line-height: 1.25rem; outline: none; }
.be-cp-input::placeholder { color: var(--beui-muted-foreground); opacity: 1; }
/* iOS zooms the page in on a focused field under 16px, and the zoom outlives the palette. */
.be-cp-input.is-touch { font-size: 1rem; line-height: 1.5rem; }
.be-cp-list { box-sizing: border-box; flex: none; overflow-y: auto; overscroll-behavior: contain; padding-inline: .5rem; scrollbar-width: none; -ms-overflow-style: none; }
.be-cp-list::-webkit-scrollbar { display: none; }
.be-cp-track { position: relative; width: 100%; }
.be-cp-empty { display: flex; height: 100%; flex-direction: column; align-items: center; justify-content: center; gap: .75rem; font-size: .875rem; line-height: 1.25rem; color: var(--beui-muted-foreground); }
.be-cp-empty-icon { display: flex; width: 2.5rem; height: 2.5rem; align-items: center; justify-content: center; border: 1px solid var(--beui-border); border-radius: 9999px; }
.be-cp-empty-icon svg { width: 1rem; height: 1rem; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.be-cp-group-label { position: absolute; top: 0; left: 0; display: flex; box-sizing: border-box; width: 100%; align-items: flex-end; padding: 0 .75rem .25rem; font-size: .75rem; line-height: 1rem; font-weight: 500; color: var(--beui-muted-foreground); }
.be-cp-row { position: absolute; top: 0; left: 0; isolation: isolate; display: flex; width: 100%; align-items: center; gap: .75rem; box-sizing: border-box; margin: 0; padding: 0 .75rem; border: 0; border-radius: .5rem; background: transparent; color: var(--beui-muted-foreground); font: inherit; font-size: .875rem; line-height: 1.25rem; text-align: left; cursor: pointer; transition: color .15s cubic-bezier(.4, 0, .2, 1); }
.be-cp-row.is-active { color: var(--beui-foreground); }
.be-cp-row[aria-disabled='true'] { opacity: .45; cursor: default; }
/* A light tint of the text colour, not a gray fill. */
.be-cp-active { position: absolute; inset: 0; z-index: 0; border-radius: .5rem; background: color-mix(in srgb, var(--beui-foreground) 6%, transparent); }
.be-cp-icon { position: relative; z-index: 10; display: inline-flex; width: 1rem; height: 1rem; flex: none; }
.be-cp-icon :deep(svg) { width: 1rem; height: 1rem; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.be-cp-label { position: relative; z-index: 10; min-width: 0; flex: 1 1 0%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.be-cp-badge { position: relative; z-index: 10; flex: none; }
.be-cp-key { display: inline-flex; box-sizing: border-box; height: 1.25rem; min-width: 1.25rem; align-items: center; justify-content: center; padding-inline: .25rem; border: 1px solid var(--beui-border); border-radius: .375rem; font-family: var(--font-sans, inherit); font-size: 11px; color: var(--beui-muted-foreground); }
.be-cp-hint { position: relative; z-index: 10; flex: none; background: var(--beui-background); }
.be-cp-footer { display: flex; box-sizing: border-box; height: 2.5rem; flex: none; align-items: center; gap: 1rem; padding-inline: 1rem; border-top: 1px solid var(--beui-border); font-size: .75rem; line-height: 1rem; color: var(--beui-muted-foreground); }
.be-cp-hints { display: inline-flex; align-items: center; gap: .375rem; }
.be-cp-footer-end { display: inline-flex; align-items: center; gap: 1rem; margin-left: auto; }
.be-cp-clear { margin: 0 -.5rem; padding: .25rem .5rem; border: 0; border-radius: 9999px; background: transparent; color: inherit; font: inherit; cursor: pointer; outline: none; transition: color .15s cubic-bezier(.4, 0, .2, 1); }
.be-cp-clear:hover { color: var(--beui-foreground); }
.be-cp-clear:focus-visible { box-shadow: 0 0 0 2px var(--beui-ring); }
</style>
