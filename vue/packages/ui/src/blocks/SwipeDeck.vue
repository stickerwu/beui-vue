<script setup lang="ts" generic="T extends SwipeDeckItem">
import { animate, useMotionValue } from 'motion-v'
import { computed, nextTick, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue'
import { useValue } from '../agents/shared'
import { layoutSpring } from '../core/motion'
import { useReducedMotion } from '../core/reduced-motion'
import { useSound } from '../sounds/use-sound'
import { liftSound } from '../sounds/lift'
import { swipeSound } from '../sounds/swipe'
import { formatMessage } from './messages'
import SwipeDeckButton from './SwipeDeckButton.vue'
import SwipeDeckCard from './SwipeDeckCard.vue'
import {
  poseY,
  swipeDeckMessages,
  type SwipeDeckDecision,
  type SwipeDeckExit,
  type SwipeDeckItem,
  type SwipeDeckMessages,
  type SwipeDirection,
} from './swipe-deck'

/**
 * A stack of cards to swipe left or right, like a dating or discovery app. The top
 * card follows the pointer and tilts from where it was grabbed; past the threshold,
 * or on a fast flick, it flies off with the release speed. The cards behind lean
 * forward as you drag and settle into place once it goes. Undo brings the last card
 * back in from the side it left.
 */
const props = withDefaults(defineProps<{
  /** Every card, top of the deck first. Swiped cards stay in the list and are skipped. */
  items: T[]
  /** Swipes made so far, oldest first, for controlled use (`v-model`). */
  modelValue?: SwipeDeckDecision[]
  /** Alias of `modelValue`. */
  value?: SwipeDeckDecision[]
  /** Swipes already made when uncontrolled. Default: []. */
  defaultValue?: SwipeDeckDecision[]
  /** Drag distance that swipes a card away on release (px). A fast flick needs less. Default: 110. */
  threshold?: number
  /** Cards drawn in the stack, the top card included. Default: 3. */
  visible?: number
  /** Show the pass, undo and like buttons under the deck. Default: true. */
  controls?: boolean
  /** Play a whoosh on each swipe and a lift on undo. Default: false. */
  sound?: boolean
  /** Accessible name for the deck. Default: "Card deck". */
  ariaLabel?: string
  /** Override any built-in string. */
  labels?: Partial<SwipeDeckMessages>
  /** Classes merged onto the root element. */
  className?: string
  /** Classes merged onto each card frame. */
  cardClassName?: string
}>(), { threshold: 110, visible: 3, controls: true, sound: false })

const emit = defineEmits<{
  'update:modelValue': [value: SwipeDeckDecision[]]
  /** Every swipe made so far, after a swipe or an undo. */
  valueChange: [value: SwipeDeckDecision[]]
  /** A card was swiped away. */
  swipe: [item: T, direction: SwipeDirection]
  /** An undo brought a card back, with the direction it had left in. */
  undo: [item: T, direction: SwipeDirection]
}>()

defineSlots<{
  /** The card's content. Fills the card frame. Like the `renderCard` prop of the React version. */
  card?(props: { item: T, index: number }): unknown
  /** Alias of `card`. */
  renderCard?(props: { item: T, index: number }): unknown
  /** Shown once every card is swiped. Default: the "No more cards" message. */
  empty?(): unknown
  /** Icon for the pass button. Default: an X icon. */
  leftIcon?(): unknown
  /** Icon for the like button. Default: a heart icon. */
  rightIcon?(): unknown
}>()

type Entry = { item: T, index: number, depth: number, leaving: boolean, exit?: SwipeDeckExit }

const reduce = useReducedMotion()
const root = useTemplateRef<HTMLElement>('root')
const t = computed(() => ({ ...swipeDeckMessages, ...props.labels }))
const playSwipe = useSound(swipeSound, { enabled: () => props.sound })
const playUndo = useSound(liftSound, { enabled: () => props.sound })

const { value: decisions, set: setDecisions } = useValue<SwipeDeckDecision[]>(
  () => props.modelValue ?? props.value,
  props.defaultValue ?? [],
  next => {
    emit('update:modelValue', next)
    emit('valueChange', next)
  },
)

// How far the top card has been dragged toward a swipe, 0 to 1. The cards behind
// move forward by it.
const lean = useMotionValue(0)
// Depth the stack still has to travel after a swipe, eased back to 0 so the cards
// behind glide forward instead of jumping a slot.
const catchUp = useMotionValue(0)
let catchUpAnimation: { stop: () => void } | undefined
// Written by the swipe, applied after the render that shows it, so the stack
// never paints a frame out of step.
let pendingAdvance: number | null = null

const restoring = shallowRef<SwipeDeckDecision | null>(null)
const announcement = shallowRef('')
// Cards that mount after the first render fade in at the back of the stack.
const ready = shallowRef(false)
onMounted(() => { ready.value = true })

// Cards that were swiped and are still animating out. A card stays here, and so
// stays mounted, until it reports `gone`; an undo takes it out again and the same
// instance springs home.
const leaving = shallowRef(new Map<string, SwipeDeckExit & { item: T }>())
function dropLeaving(id: string) {
  if (!leaving.value.has(id)) return
  const next = new Map(leaving.value)
  next.delete(id)
  leaving.value = next
}

const decidedIds = computed(() => new Set(decisions.value.map(decision => decision.id)))
const remaining = computed(() => props.items.filter(item => !decidedIds.value.has(item.id)))
const top = computed(() => remaining.value[0])
const shown = computed(() => remaining.value.slice(0, Math.max(1, props.visible)))
const last = computed(() => decisions.value.at(-1))
const lastItem = computed(() => (last.value ? props.items.find(item => item.id === last.value?.id) : undefined))
const position = computed(() => decisions.value.length + 1)

// Ordered by the card's place in `items`, so a card changing role never moves in the DOM
// (which would drop focus); stacking order comes from z-index.
const entries = computed<Entry[]>(() => {
  const order = new Map(props.items.map((item, index) => [item.id, index]))
  const live: Entry[] = shown.value.map((item, depth) => ({ item, index: order.get(item.id) ?? 0, depth, leaving: false }))
  const liveIds = new Set(live.map(entry => entry.item.id))
  for (const [id, exit] of leaving.value) {
    // Only a card that is still swiped away leaves; a parent that undid it or ignored the swipe keeps it live.
    if (!decidedIds.value.has(id) || liveIds.has(id)) continue
    live.push({ item: exit.item, index: order.get(id) ?? 0, depth: 0, leaving: true, exit })
  }
  return live.sort((a, b) => a.index - b.index)
})

watch(() => top.value?.id, () => {
  const leaned = pendingAdvance
  if (leaned === null) return
  pendingAdvance = null
  // Every card moved up a slot; start them where they were drawn.
  catchUpAnimation?.stop()
  catchUp.set(Math.max(catchUp.get() + leaned - 1, -props.visible))
  lean.set(0)
  if (reduce.value) catchUp.set(0)
  else catchUpAnimation = animate(catchUp, 0, layoutSpring)
}, { flush: 'post' })

onBeforeUnmount(() => catchUpAnimation?.stop())

async function swipe(direction: SwipeDirection, velocity?: { x: number, y: number }) {
  const current = top.value
  if (!current) return
  pendingAdvance = lean.get()
  restoring.value = null
  // Registered before the decision lands, so the card is never missing from one render.
  leaving.value = new Map(leaving.value).set(current.id, { item: current, direction, vx: velocity?.x ?? 0, vy: velocity?.y ?? 0 })
  setDecisions([...decisions.value, { id: current.id, direction }])
  emit('swipe', current, direction)
  await nextTick()
  if (!decidedIds.value.has(current.id)) {
    pendingAdvance = null
    dropLeaving(current.id)
    return
  }
  announcement.value = formatMessage(direction === 'left' ? t.value.swipedLeft : t.value.swipedRight, { label: current.label })
  playSwipe()
}

async function undo() {
  const previous = last.value
  if (!previous) return
  const item = lastItem.value
  restoring.value = previous
  setDecisions(decisions.value.slice(0, -1))
  if (item) emit('undo', item, previous.direction)
  await nextTick()
  if (decidedIds.value.has(previous.id)) {
    restoring.value = null
    return
  }
  dropLeaving(previous.id)
  if (item) {
    announcement.value = formatMessage(t.value.restored, { label: item.label })
  }
  playUndo()
}

// Check focus before the old card becomes inert or the pressed control disables.
// Move only if that element would lose focus, including on a controlled update.
watch([top, last], async ([current, decision], [previous]) => {
  const active = document.activeElement
  if (!active || !root.value?.contains(active)) return
  const card = active.matches('[data-swipe-top], .be-deck-empty')
  const undo = active.matches('.be-deck-btn.tone-undo')
  const losesFocus = undo ? !decision || !previous : !current && active.matches('.be-deck-btn')
  if (!card && !losesFocus) return
  await nextTick()
  const fallback = props.controls && decision ? '.be-deck-btn.tone-undo' : '.be-deck-empty'
  const target = current ? '[data-swipe-top]' : fallback
  root.value?.querySelector<HTMLElement>(target)?.focus({ preventScroll: true })
})

// The top card is a tab stop: left passes, right likes, Backspace or Delete undoes.
function onKeydown(event: KeyboardEvent) {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
  const target = event.target as HTMLElement
  const card = target.matches('[data-swipe-top]')
  if (!card && (top.value || !target.matches('.be-deck-empty, .be-deck-btn.tone-undo'))) return
  if (card && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
    event.preventDefault()
    swipe(event.key === 'ArrowLeft' ? 'left' : 'right')
  } else if (last.value && (event.key === 'Backspace' || event.key === 'Delete')) {
    event.preventDefault()
    undo()
  }
}
</script>

<template>
  <section ref="root" class="be-deck" :class="className" :aria-label="ariaLabel ?? t.label" @keydown="onKeydown">
    <div :style="{ paddingBottom: `${poseY(Math.max(1, visible) - 1)}px` }">
      <div class="be-deck-stage">
        <div v-if="!top" class="be-deck-empty" :tabindex="!controls && last ? 0 : -1"><slot name="empty">{{ t.empty }}</slot></div>
        <SwipeDeckCard
          v-for="entry in entries"
          :key="entry.item.id"
          :id="entry.item.id"
          :depth="entry.depth"
          :count="shown.length"
          :threshold="threshold"
          :lean="lean"
          :catch-up="catchUp"
          :fade-in="ready"
          :enter-from="restoring?.id === entry.item.id ? restoring.direction : undefined"
          :leaving="entry.leaving"
          :exit="entry.exit"
          :label="entry.depth === 0 && !entry.leaving ? formatMessage(t.card, { index: position, count: items.length }) : undefined"
          :left-label="t.left"
          :right-label="t.right"
          :class-name="cardClassName"
          @release="swipe"
          @gone="dropLeaving(entry.item.id)"
        >
          <slot v-if="$slots.renderCard" name="renderCard" :item="entry.item" :index="entry.index" />
          <slot v-else name="card" :item="entry.item" :index="entry.index" />
        </SwipeDeckCard>
      </div>
    </div>

    <div v-if="controls" class="be-deck-controls">
      <SwipeDeckButton :label="t.left" :disabled="!top" tone="pass" size="lg" @press="swipe('left')">
        <slot name="leftIcon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
        </slot>
      </SwipeDeckButton>
      <SwipeDeckButton :label="t.undo" :disabled="!last" tone="undo" size="sm" @press="undo">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" /></svg>
      </SwipeDeckButton>
      <SwipeDeckButton :label="t.right" :disabled="!top" tone="like" size="lg" @press="swipe('right')">
        <slot name="rightIcon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" /></svg>
        </slot>
      </SwipeDeckButton>
    </div>

    <div aria-live="polite" class="be-deck-sr">{{ announcement }}{{ !top && !$slots.empty ? ' ' + t.empty : '' }}</div>
  </section>
</template>

<style scoped>
.be-deck { box-sizing: border-box; width: 100%; max-width: 15rem; }
.be-deck-stage { position: relative; isolation: isolate; width: 100%; aspect-ratio: 3 / 4; }
.be-deck-empty {
  position: absolute; inset: 0; display: grid; place-items: center; box-sizing: border-box; padding: 1.5rem;
  border: 1px dashed var(--beui-border); border-radius: 1rem; text-align: center;
  color: var(--beui-muted-foreground); font-size: .875rem; line-height: 1.25rem;
}
.be-deck-controls { display: flex; align-items: center; justify-content: center; gap: .75rem; margin-top: 1.25rem; }
.be-deck-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
