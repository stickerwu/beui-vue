<script lang="ts">
import type { VNodeChild } from 'vue'
import { liquidActionMenuMessages, type LiquidActionMenuMessages } from './messages'

/** One action in the menu. */
export interface LiquidActionItem {
  /** Stable key for the action. */
  id: string
  /** Text shown in the pill. */
  label: string
  /** Icon shown before the label, about 16px. */
  icon?: VNodeChild
  /** Called when the action is picked. */
  onSelect?: () => void
  /** Shows the action but blocks picking it. Default: false. */
  disabled?: boolean
}
</script>

<script setup lang="ts">
import { motion, motionValue, type MotionValue } from 'motion-v'
import { computed, onBeforeUnmount, onMounted, shallowRef, useId, useTemplateRef, watch, type FunctionalComponent } from 'vue'
import { useDismiss } from '../core/dismiss'
import { easeOut } from '../core/motion'
import { useReducedMotion } from '../core/reduced-motion'
import { useOpenState } from '../primitives/state'
import { GOO_BLUR, GOO_MATRIX, gooAt, measure, sameGeometry, STAGGER, type Geometry } from './liquid-action-menu'
import LiquidActionMenuAction from './LiquidActionMenuAction.vue'
import LiquidActionMenuBlob from './LiquidActionMenuBlob.vue'

/**
 * A round trigger that opens a stack of action pills. Each pill buds off the
 * trigger as a drop of liquid, travels to its place and spreads into shape
 * before its label fades in; closing pulls them back in.
 */
const props = withDefaults(defineProps<{
  /** Actions, listed top to bottom. */
  items: readonly LiquidActionItem[]
  /** Whether the menu is open (controlled). */
  open?: boolean
  /** Initial open state when uncontrolled. Default: false. */
  defaultOpen?: boolean
  /** Side of the trigger the actions rise toward. Default: 'top'. */
  side?: 'top' | 'bottom'
  /** How the pills line up against the trigger. Default: 'end'. */
  align?: 'start' | 'center' | 'end'
  /** Space between pills and between the trigger and the nearest pill, in px. Default: 10. */
  gap?: number
  /** Close the menu after an action is picked. Default: true. */
  closeOnSelect?: boolean
  /** Icon in the trigger, turned 45 degrees while open. Default: a plus. */
  icon?: VNodeChild
  /** Translated strings. */
  labels?: Partial<LiquidActionMenuMessages>
  /** Class names for the root. */
  className?: string
  /** Class names for the trigger button. */
  triggerClassName?: string
  /** Class names for every action pill. */
  itemClassName?: string
}>(), {
  // `undefined` keeps `open` uncontrolled until the parent binds it.
  open: undefined,
  defaultOpen: false,
  side: 'top',
  align: 'end',
  gap: 10,
  closeOnSelect: true,
  icon: undefined,
})
const emit = defineEmits<{
  'update:open': [open: boolean]
  /** Called when the menu opens or closes. */
  openChange: [open: boolean]
}>()

const t = computed(() => ({ ...liquidActionMenuMessages, ...props.labels }))
const reduce = useReducedMotion()
const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
const listId = `be-liquid-list-${uid}`
const gooId = `be-liquid-goo-${uid}`

const { open, setOpen } = useOpenState(
  () => props.open,
  props.defaultOpen,
  next => { emit('update:open', next); emit('openChange', next) },
)

const Render: FunctionalComponent<{ content: VNodeChild }> = renderProps => renderProps.content
const hasIcon = computed(() => props.icon != null && props.icon !== false)

const rootEl = useTemplateRef<HTMLElement>('rootEl')
const triggerEl = useTemplateRef<HTMLElement>('triggerEl')
const blurEl = useTemplateRef<SVGFEGaussianBlurElement>('blurEl')
const discEl = useTemplateRef<HTMLElement>('discEl')
const rows: (HTMLElement | null)[] = []
const geo = shallowRef<Geometry | null>(null)

function setRow(index: number, element: unknown) {
  rows[index] = element instanceof HTMLElement ? element : null
}

const itemsKey = computed(() => props.items.map(item => item.id).join('|'))
const layoutKey = computed(() => `${itemsKey.value}|${props.side}|${props.align}|${props.gap}`)

// Pills stay laid out while closed, so the root never changes size and the
// drops know where to go before the first open.
let observer: ResizeObserver | undefined
function update() {
  const root = rootEl.value
  const trigger = triggerEl.value
  if (!root || !trigger) return
  const next = measure(root, trigger, rows.slice(0, props.items.length))
  if (!sameGeometry(geo.value, next)) geo.value = next
}
function connect() {
  observer?.disconnect()
  update()
  if (typeof ResizeObserver === 'undefined') return
  observer = new ResizeObserver(update)
  if (rootEl.value) observer.observe(rootEl.value)
  for (const row of rows.slice(0, props.items.length)) if (row) observer.observe(row)
}
onMounted(connect)
watch(layoutKey, connect, { flush: 'post' })
onBeforeUnmount(() => observer?.disconnect())

// The action just picked, which pulls back last so the choice reads.
const picked = shallowRef<string | null>(null)

function close(refocus: boolean, pickedId: string | null = null) {
  picked.value = pickedId
  setOpen(false)
  if (refocus && rootEl.value?.contains(document.activeElement)) triggerEl.value?.focus()
}
function toggle() {
  if (open.value) return close(false)
  picked.value = null
  setOpen(true)
}
function pick(item: LiquidActionItem) {
  item.onSelect?.()
  if (props.closeOnSelect) close(true, item.id)
}
useDismiss(open, reason => close(reason === 'escape'), rootEl)

// One progress value per action, shared by its drop in the goo layer and its
// pill in the list. Created once per id and kept while the action exists.
const progress = new Map<string, MotionValue<number>>()
function progressFor(key: string) {
  let value = progress.get(key)
  if (!value) {
    value = motionValue(open.value ? 1 : 0)
    progress.set(key, value)
  }
  return value
}
watch(() => props.items.map(item => item.id), ids => {
  for (const key of [...progress.keys()]) if (!ids.includes(key)) progress.delete(key)
})

const blobs = computed(() => {
  const current = geo.value
  if (!current) return []
  return props.items.flatMap((item, index) => {
    const target = current.items[index]
    return target ? [{ id: item.id, target }] : []
  })
})

// The goo follows the drops: thicker while any is moving, and the trigger swells
// while one is tearing off it or merging back. Written straight to the filter and
// the trigger's copy each frame, outside Vue's render.
watch([geo, reduce, itemsKey], (_, __, onCleanup) => {
  if (!geo.value || reduce.value) {
    if (discEl.value) discEl.value.style.transform = ''
    return
  }
  const values = props.items.flatMap(item => progress.get(item.id) ?? [])
  const sync = () => {
    const { blur, scale } = gooAt(values.map(value => value.get()))
    blurEl.value?.setAttribute('stdDeviation', blur.toFixed(2))
    if (discEl.value) discEl.value.style.transform = `scale(${scale.toFixed(4)})`
  }
  sync()
  const stops = values.map(value => value.on('change', sync))
  onCleanup(() => {
    for (const stop of stops) stop()
  })
}, { flush: 'post' })

// Stagger delays. Opening: farthest leaves first. Closing: nearest goes home
// first, except a picked action, which goes last.
const delays = computed(() => {
  const count = props.items.length
  const nearestFirst = props.items.map((_, index) => (props.side === 'top' ? count - 1 - index : index))
  const pickedIndex = picked.value === null ? -1 : props.items.findIndex(item => item.id === picked.value)
  return props.items.map((_, index) => {
    const near = nearestFirst[index] ?? 0
    let slot = near
    if (open.value) slot = count - 1 - near
    else if (pickedIndex !== -1) slot = index === pickedIndex ? count - 1 : near - (near > (nearestFirst[pickedIndex] ?? 0) ? 1 : 0)
    return slot * STAGGER
  })
})
</script>

<template>
  <div
    ref="rootEl"
    class="be-liquid-menu"
    :class="[`is-align-${align}`, className]"
    :style="{ gap: `${gap}px` }"
  >
    <!-- Goo layer: a copy of the trigger and one drop per action, blurred and cut
         back to solid shapes so they melt together up close. -->
    <div
      v-if="geo"
      aria-hidden="true"
      class="be-liquid-goo"
      :style="{ filter: reduce ? undefined : `url(#${gooId})` }"
    >
      <svg class="be-liquid-defs" width="0" height="0" focusable="false">
        <defs>
          <filter :id="gooId" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB">
            <feGaussianBlur ref="blurEl" in="SourceGraphic" :stdDeviation="GOO_BLUR" result="blur" />
            <feColorMatrix in="blur" type="matrix" :values="GOO_MATRIX" result="goo" />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>
      <div
        ref="discEl"
        class="be-liquid-disc"
        :style="{ left: `${geo.trigger.x}px`, top: `${geo.trigger.y}px`, width: `${geo.trigger.w}px`, height: `${geo.trigger.h}px` }"
      />
      <template v-if="!reduce">
        <LiquidActionMenuBlob
          v-for="blob in blobs"
          :key="blob.id"
          :progress="progressFor(blob.id)"
          :geo="geo"
          :target="blob.target"
        />
      </template>
    </div>

    <!-- First in the DOM so Tab goes from the trigger into the actions; flex order
         puts it below or above them on screen. -->
    <button
      ref="triggerEl"
      type="button"
      class="be-liquid-trigger"
      :class="triggerClassName"
      :aria-expanded="open"
      :aria-controls="listId"
      :aria-label="t.trigger"
      @click="toggle"
    >
      <motion.span
        aria-hidden="true"
        class="be-liquid-trigger-icon"
        :initial="false"
        :animate="{ rotate: open && !reduce ? 45 : 0 }"
        :transition="{ duration: reduce ? 0 : 0.3, ease: easeOut }"
      >
        <Render v-if="hasIcon" :content="icon" />
        <svg v-else-if="reduce && open" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </svg>
        <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M5 12h14" />
          <path d="M12 5v14" />
        </svg>
      </motion.span>
    </button>

    <ul
      :id="listId"
      class="be-liquid-list"
      :class="[`is-align-${align}`, side === 'top' ? 'is-top' : 'is-bottom', { 'is-open': open }]"
      :inert="open ? undefined : true"
      :aria-hidden="open ? undefined : true"
      :style="{ gap: `${gap}px` }"
    >
      <li
        v-for="(item, index) in items"
        :key="item.id"
        :ref="element => setRow(index, element)"
        class="be-liquid-row"
      >
        <LiquidActionMenuAction
          :item="item"
          :open="open"
          :reduce="reduce"
          :progress="progressFor(item.id)"
          :delay="delays[index] ?? 0"
          :class-name="itemClassName"
          @pick="pick(item)"
        />
      </li>
    </ul>
  </div>
</template>

<style scoped>
.be-liquid-menu {
  position: relative;
  isolation: isolate;
  display: inline-flex;
  flex-direction: column;
  pointer-events: none;
}
.be-liquid-menu.is-align-start,
.be-liquid-list.is-align-start { align-items: flex-start; }
.be-liquid-menu.is-align-center,
.be-liquid-list.is-align-center { align-items: center; }
.be-liquid-menu.is-align-end,
.be-liquid-list.is-align-end { align-items: flex-end; }

.be-liquid-goo { position: absolute; inset: 0; z-index: -10; }
.be-liquid-defs { position: absolute; }
.be-liquid-disc { position: absolute; border-radius: 9999px; background: var(--beui-primary); }

.be-liquid-trigger {
  pointer-events: auto;
  position: relative;
  order: 2;
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  width: 2.75rem;
  height: 2.75rem;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 9999px;
  background: var(--beui-primary);
  color: var(--beui-primary-foreground);
  cursor: pointer;
  outline: none;
}
.be-liquid-trigger:focus-visible { box-shadow: 0 0 0 2px var(--beui-background), 0 0 0 4px var(--beui-ring); }
.be-liquid-trigger-icon { display: inline-flex; }

.be-liquid-list {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}
.be-liquid-list.is-top { order: 1; }
.be-liquid-list.is-bottom { order: 3; }
.be-liquid-list.is-open { pointer-events: auto; }
.be-liquid-row { display: flex; }
</style>
