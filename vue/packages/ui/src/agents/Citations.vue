<script setup lang="ts">
import { motion } from 'motion-v'
import { useReducedMotion } from '../core/reduced-motion'
import { computed, onBeforeUnmount, onMounted, shallowRef, useId } from 'vue'
import { swapSpring } from '../core/motion'
import { useOpenState } from '../primitives/state'
import AgentIcon from './AgentIcon.vue'
import AgentReveal from './AgentReveal.vue'
import CitationList from './CitationList.vue'
import { citationTargetId, type CitationItem, type Labels } from './shared'

const props = withDefaults(defineProps<{ citations: CitationItem[], title?: string, open?: boolean, defaultOpen?: boolean, idPrefix?: string, labels?: Labels }>(), { open: undefined, defaultOpen: false })
const emit = defineEmits<{ 'update:open': [value: boolean], openChange: [value: boolean] }>()
const { open, setOpen } = useOpenState(() => props.open, props.defaultOpen, next => { emit('update:open', next); emit('openChange', next) })
const reduce = useReducedMotion()
const baseId = useId()
const contentId = `${baseId}-content`
const prefix = computed(() => props.idPrefix ?? `citation-${baseId}`)

// A marker links to its source row. While the list is folded that row is hidden, so the jump would
// land on nothing: open the list, light the row, then bring it into view once it is shown.
const highlightedId = shallowRef<string>()
let scrollTimer: ReturnType<typeof setTimeout> | undefined
// Returns true when the hash names one of this list's sources. Focus stays where it was, on the marker.
function reveal(hash: string) {
  const citation = props.citations.find(item => citationTargetId(prefix.value, item.id) === hash)
  if (!citation) return false
  if (!open.value) setOpen(true)
  highlightedId.value = citation.id
  clearTimeout(scrollTimer)
  // After the list has opened, bring the row just into view: no jump to the top of the page, where a
  // sticky header would cover it.
  scrollTimer = setTimeout(() => {
    document.getElementById(hash)?.scrollIntoView({ block: 'nearest', behavior: reduce.value ? 'auto' : 'smooth' })
  }, 0)
  return true
}
function decode(hash: string) {
  try { return decodeURIComponent(hash) } catch { return hash }
}
function onHash() { reveal(decode(window.location.hash.slice(1))) }
// Marker clicks are handled here rather than as a plain jump, which lands on nothing while the list
// is folded and pins the row under the page header when it is open.
function onClick(event: MouseEvent) {
  const link = (event.target as Element | null)?.closest?.("a[href^='#']")
  if (!link) return
  if (reveal(decode(link.getAttribute('href')?.slice(1) ?? ''))) event.preventDefault()
}
onMounted(() => {
  window.addEventListener('hashchange', onHash)
  document.addEventListener('click', onClick)
})
onBeforeUnmount(() => {
  window.removeEventListener('hashchange', onHash)
  document.removeEventListener('click', onClick)
  clearTimeout(scrollTimer)
})
</script>

<template>
  <div class="cs-root">
    <button type="button" class="cs-trigger" :aria-expanded="open" :aria-controls="contentId" @click="setOpen(!open)">
      <AgentIcon name="BookOpenText" :size="16" />
      <span class="cs-title">{{ title ?? labels?.title ?? 'Sources' }}</span>
      <span class="cs-count">{{ citations.length }}</span>
      <motion.span aria-hidden="true" class="cs-chevron" :initial="false" :animate="{ rotate: open ? 180 : 0 }" :transition="reduce ? { duration: 0 } : swapSpring"><AgentIcon name="ChevronDown" :size="14" /></motion.span>
    </button>
    <AgentReveal :id="contentId" :open="open">
      <CitationList :citations="citations" :id-prefix="prefix" :highlighted-id="highlightedId" class="cs-list"><template v-if="$slots.source" #source="scope"><slot name="source" v-bind="scope" /></template></CitationList>
    </AgentReveal>
  </div>
</template>

<style scoped>
.cs-root { width: 100%; font-size: .875rem; line-height: 1.25rem; }
.cs-trigger { display: flex; min-height: 2rem; align-items: center; gap: .5rem; margin-left: -.25rem; padding: 0 .25rem; border: 0; border-radius: 9999px; background: none; font: inherit; text-align: left; color: var(--beui-muted-foreground); cursor: pointer; outline: none; transition: color .15s; }
.cs-trigger:hover { color: var(--beui-foreground); }
.cs-trigger:focus-visible { box-shadow: 0 0 0 2px var(--beui-ring); }
.cs-title { font-weight: 500; }
.cs-count { border-radius: 9999px; background: color-mix(in oklab, var(--beui-foreground) 6%, transparent); padding: .125rem .375rem; font-size: 11px; line-height: calc(1.25 / .875); font-weight: 500; font-variant-numeric: tabular-nums; }
.cs-chevron { display: inline-flex; color: color-mix(in oklab, var(--beui-muted-foreground) 60%, transparent); }
.cs-list { margin-top: .25rem; }
</style>
