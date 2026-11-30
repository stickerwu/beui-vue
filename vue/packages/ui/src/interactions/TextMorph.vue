<script setup lang="ts">
/**
 * Morphs one string into another. Letters the two strings share (paired by their longest common
 * subsequence) glide on a spring from where they are drawn to their new place. Letters that leave
 * ride along with their nearest neighbour that stays while they drop and fade; new letters spring up
 * from where theirs came from; the box springs to the new width. A change mid-morph retargets every
 * spring from where it is.
 */
import { animate, AnimatePresence, motion } from 'motion-v'
import { Comment, Fragment, isVNode, onBeforeUpdate, shallowRef, useTemplateRef, watch } from 'vue'
import { easeOut, layoutSpring, swapSpring } from '../core/motion'
import { useReducedMotion } from '../core/reduced-motion'
import { firstMorph, nextMorph } from './text-morph-diff'

defineOptions({ name: 'TextMorph' })
const slots = defineSlots<{
  /** The text to show. Changing it morphs from the previous string. */
  default?(): unknown
}>()

// Letters arrive one at a time and spring up into place. This spring is a little looser than
// swapSpring on purpose: a small settle on each letter is what makes the sequence read as letters
// landing rather than a fade.
const LETTER_SPRING = { type: 'spring', stiffness: 520, damping: 22, mass: 0.6 } as const
const STAGGER_IN = 0.035
// Leaving letters go faster than new ones arrive, so the exit never holds up the entry.
const STAGGER_OUT = 0.02
const RISE = 8
const FADE_IN = { duration: 0.16, ease: easeOut } as const
const FADE_OUT = { duration: 0.12, ease: easeOut } as const

/** The plain text of the default slot, spaces included. */
function textOf(nodes: unknown): string {
  if (typeof nodes === 'string' || typeof nodes === 'number') return String(nodes)
  if (!Array.isArray(nodes)) return ''
  let out = ''
  for (const node of nodes) {
    if (!isVNode(node)) out += textOf(node)
    else if (node.type !== Comment) out += textOf(node.type === Fragment || Array.isArray(node.children) ? node.children : typeof node.children === 'string' ? node.children : '')
  }
  return out
}

const reduce = useReducedMotion()
const readText = () => textOf(slots.default?.())
const morph = shallowRef(firstMorph(readText()))
const root = useTemplateRef<HTMLElement>('root')
const box = useTemplateRef<HTMLElement>('box')

/** The x a glyph is drawn at right now, mid-slide included. */
function drawnX(el: HTMLElement) {
  const transform = getComputedStyle(el).transform
  return transform && transform !== 'none' ? new DOMMatrixReadOnly(transform).m41 : 0
}

function glyphElements(row: HTMLElement) {
  const found = new Map<number, HTMLElement>()
  for (const child of row.children) {
    const id = (child as HTMLElement).dataset.glyph
    if (id !== undefined) found.set(Number(id), child as HTMLElement)
  }
  return found
}

/** Each glyph's layout x inside the row, transforms excluded. */
function layoutOf(ids: number[], els: Map<number, HTMLElement>, row: HTMLElement) {
  const origin = row.getBoundingClientRect().left
  const out = new Map<number, number>()
  for (const id of ids) {
    const el = els.get(id)
    if (el) out.set(id, el.getBoundingClientRect().left - origin - drawnX(el))
  }
  return out
}

// What the row looked like just before the change, and the letters that left it.
let before = new Map<number, number>()
let leaving = new Map<number, HTMLElement>()

// Runs before each re-render, while the old letters are still laid out: measure them, then pin the
// ones that leave where they are, out of the flow, so the new layout closes up around them (the
// upstream `popLayout`, which pins with the same offset box). The slot is read here rather than in a
// computed, so new slot content from a parent re-render (a v-for item, a scoped value) is seen too;
// the template renders the slot as well, so the slot's reactive reads re-render this component.
onBeforeUpdate(() => {
  const next = readText()
  const previous = morph.value
  if (previous.text === next) return
  const following = nextMorph(previous, next)
  const row = root.value
  before = new Map()
  leaving = new Map()
  if (row) {
    const els = glyphElements(row)
    before = layoutOf(previous.glyphs.map(glyph => glyph.id), els, row)
    const kept = new Set(following.glyphs.map(glyph => glyph.id))
    for (const { id } of previous.glyphs) {
      const el = els.get(id)
      if (kept.has(id) || !el) continue
      leaving.set(id, el)
    }
    // Read every box before writing any, so pinning one letter never shifts the next one's box.
    const boxes = [...leaving].map(([, el]) => ({ el, top: el.offsetTop, left: el.offsetLeft, width: el.offsetWidth, height: el.offsetHeight }))
    for (const { el, top, left, width, height } of boxes) {
      Object.assign(el.style, { position: 'absolute', top: `${top}px`, left: `${left}px`, width: `${width}px`, height: `${height}px` })
    }
  }
  morph.value = following
})

// Runs after the DOM update and before paint (the upstream layout effect).
watch(morph, current => {
  const row = root.value
  if (!row) return
  const els = glyphElements(row)
  const next = layoutOf(current.glyphs.map(glyph => glyph.id), els, row)
  // The box springs to the row's new width. Until the first change it has no width of its own, so
  // that first write starts from the natural width the new text already gave it, as upstream.
  if (box.value) animate(box.value, { width: row.offsetWidth }, reduce.value ? { duration: 0 } : swapSpring)
  if (reduce.value || before.size === 0) return
  const travel = (id: number) => {
    const from = before.get(id)
    const to = next.get(id)
    return from === undefined || to === undefined ? 0 : to - from
  }
  for (const glyph of current.glyphs) {
    const el = els.get(glyph.id)
    if (!el) continue
    if (before.has(glyph.id)) {
      // Kept: jump back to where it is drawn, then spring to the new place.
      const from = drawnX(el) - travel(glyph.id)
      if (Math.abs(from) > 0.5) animate(el, { x: [from, 0] }, layoutSpring)
    } else {
      // New: start where its anchor came from and travel in with it.
      const anchor = current.enterAnchor.get(glyph.id)
      const from = anchor === undefined ? 0 : -travel(anchor)
      if (Math.abs(from) > 0.5) animate(el, { x: [from, 0] }, layoutSpring)
    }
  }
  // Leaving: pinned where they were; ride the anchor out.
  for (const [id, anchor] of current.leaveAnchor) {
    const el = leaving.get(id)
    const shift = travel(anchor)
    if (el && Math.abs(shift) > 0.5) animate(el, { x: drawnX(el) + shift }, layoutSpring)
  }
}, { flush: 'post' })

// Variant functions read the latest morph when they resolve, so a leaving letter learns its place in
// the departure order from the change that removed it.
function variantsFor(id: number) {
  return {
    // Each new letter springs up from just below, on its own beat.
    enter: { opacity: 0, y: reduce.value ? 0 : RISE },
    shown: () => {
      const delay = reduce.value ? 0 : (morph.value.enterOrder.get(id) ?? 0) * STAGGER_IN
      return { opacity: 1, y: 0, transition: { y: { ...LETTER_SPRING, delay }, opacity: { ...FADE_IN, delay } } }
    },
    // Leaving letters drop back down the way new ones rise, last letter first.
    gone: () => {
      const delay = reduce.value ? 0 : (morph.value.leaveOrder.get(id) ?? 0) * STAGGER_OUT
      return { opacity: 0, y: reduce.value ? 0 : RISE, transition: { y: { ...LETTER_SPRING, delay }, opacity: { ...FADE_OUT, delay } } }
    },
  }
}
</script>

<template>
  <!-- A plain element rather than a motion component, so the slot renders in this component's own
       render and a new label re-renders it (and runs the measuring hook above). -->
  <span ref="box" class="be-text-morph">
    <span class="be-text-morph-sr"><slot /></span>
    <span ref="root" aria-hidden="true" class="be-text-morph-row">
      <AnimatePresence :initial="false">
        <motion.span
          v-for="glyph in morph.glyphs"
          :key="glyph.id"
          :data-glyph="glyph.id"
          class="be-text-morph-glyph"
          :variants="variantsFor(glyph.id)"
          initial="enter"
          animate="shown"
          exit="gone"
        >{{ glyph.char }}</motion.span>
      </AnimatePresence>
    </span>
  </span>
</template>

<style scoped>
.be-text-morph { display: inline-block; white-space: pre; }
.be-text-morph-row { position: relative; display: inline-flex; white-space: pre; }
.be-text-morph-glyph { display: inline-block; }
.be-text-morph-sr { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
</style>
