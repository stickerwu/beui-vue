<script lang="ts">
export const contextMeterMessages = {
  trigger: 'Context window: {percent}% used, {used} of {limit} tokens',
  collapse: 'Hide context breakdown',
  tokens: '/ {limit} tokens',
  free: 'Free',
  warning: 'Nearing the limit. Compact to free up space.',
  danger: 'Almost full. Older messages may be dropped.',
  compact: 'Compact',
  compacting: 'Compacting',
  warningReached: 'Context window {percent}% full',
}

export type ContextMeterMessages = typeof contextMeterMessages

export interface ContextSegment {
  /** Stable identifier for this segment. */
  key: string
  /** Label in the context breakdown. */
  label: string
  /** Number of tokens used by this segment. */
  tokens: number
}

const compactFormat = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 })
const shades = [100, 65, 40, 25]

// The pill grows into the panel with a light overshoot that settles fast, a touch
// springier than layoutSpring because this panel is a small readout, not a menu.
const MORPH_OPEN = { type: 'spring', duration: 0.5, bounce: 0.2 } as const
// Folding back lands on the pill with just a hint of give; the open bounce would pinch it.
const MORPH_CLOSE = { type: 'spring', duration: 0.4, bounce: 0.12 } as const
// From the keyboard, or with reduced motion: no morph at all.
const INSTANT = { duration: 0 } as const
// The ring and bar spring to new values with a slight settle.
const FILL = { type: 'spring', duration: 0.55, bounce: 0.18 } as const
// On open the bar springs out from zero one segment after another, once the panel has grown.
const BAR_DELAY = 0.12
const BAR_STAGGER = 0.05
const CONTENT_OUT = { duration: 0.12, ease: easeOut } as const
const LIST = { hidden: {}, show: { transition: { staggerChildren: 0.03, delayChildren: 0.06 } } }
const ITEM = {
  hidden: { opacity: 0, y: 4, filter: 'blur(2px)' },
  show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.22, ease: easeOut } },
}
</script>

<script setup lang="ts">
import { AnimatePresence, motion } from 'motion-v'
import { computed, nextTick, shallowRef, useId, useTemplateRef, watch } from 'vue'
import Tooltip from '../controls/tooltip/Tooltip.vue'
import { useDismiss } from '../core/dismiss'
import { easeOut } from '../core/motion'
import { useReducedMotion } from '../core/reduced-motion'
import { useOpenState } from '../primitives/state'
import AnimatedNumber from '../numeric/AnimatedNumber.vue'

const props = withDefaults(defineProps<{
  /** Segment counts in display order. */
  segments: ContextSegment[]
  /** Size of the context window in tokens. */
  limit: number
  /** Share from 0 to 1 where the meter turns to the warning color. */
  warnAt?: number
  /** Share from 0 to 1 where the meter turns to the danger color. */
  dangerAt?: number
  /** Shows the Compact button and handles a request to compact the context. */
  onCompact?: () => void
  /** Disables the Compact button and shows a busy indicator. */
  compacting?: boolean
  /** Formats a token count for display. */
  formatTokens?: (tokens: number) => string
  /** Direction the breakdown opens from the pill. */
  side?: 'top' | 'bottom'
  /** Edge the breakdown and pill share. */
  align?: 'start' | 'end'
  /** Overrides built-in labels and announcements. */
  labels?: Partial<ContextMeterMessages>
  /** Controls whether the breakdown is open. */
  open?: boolean
  /** Initial open state when uncontrolled. */
  defaultOpen?: boolean
}>(), {
  warnAt: 0.8, dangerAt: 0.95, compacting: false,
  formatTokens: (tokens: number) => compactFormat.format(tokens).toLowerCase(),
  side: 'top', align: 'start', open: undefined, defaultOpen: false,
})

const emit = defineEmits<{
  'update:open': [open: boolean]
}>()
const panelId = `be-context-${useId()}`
const root = useTemplateRef<HTMLElement>('root')
const details = useTemplateRef<HTMLElement>('details')
const reduce = useReducedMotion()
const { open, setOpen } = useOpenState(() => props.open, props.defaultOpen, next => emit('update:open', next))
// Opened or closed from the keyboard: skip the morph.
const instant = shallowRef(false)
// Set when the panel closes holding focus: the trigger gets it back after the
// content has left, unless an outside press moved focus to its own control.
const restoreFocus = shallowRef(false)
// A meter that mounts open (`open` or `defaultOpen`) shows its final numbers at once,
// so server-rendered markup carries the visible breakdown and the real total. Only the
// first render: any later open, by the user or the parent, animates as usual.
const mountedOpen = shallowRef(open.value)
watch(open, () => { mountedOpen.value = false; entered.value = false })
// The surface keeps measuring from the first render, so the first close still folds.
const animateLayout = computed(() => !reduce.value && !instant.value)
const animateContent = computed(() => animateLayout.value && !mountedOpen.value)
// A bar segment only staggers on the open that mounts it; later changes spring in place.
const entered = shallowRef(false)
const springIn = computed(() => animateContent.value)
const morph = computed(() => reduce.value || instant.value ? INSTANT : open.value ? MORPH_OPEN : MORPH_CLOSE)
const fill = computed(() => reduce.value ? INSTANT : FILL)
const delayFor = (index: number) => entered.value ? 0 : BAR_DELAY + index * BAR_STAGGER
const onBarDone = (index: number) => { if (index === rows.value.length - 1) entered.value = true }

function changeOpen(next: boolean, now: boolean) {
  if (!next && root.value?.contains(document.activeElement)) restoreFocus.value = true
  instant.value = now
  setOpen(next)
}

function toggle(keyboard: boolean) {
  changeOpen(!open.value, keyboard)
}

useDismiss(open, reason => {
  changeOpen(false, reason === 'escape')
}, root)

watch(open, async value => {
  if (value || !restoreFocus.value) return
  restoreFocus.value = false
  await nextTick()
  // Let an outside press focus its own control; only reclaim focus that is
  // still inside the closing panel, or dropped when its control unmounts.
  const active = document.activeElement
  if (!open.value && (active === document.body || details.value?.contains(active))) {
    root.value?.querySelector('button')?.focus({ preventScroll: true })
  }
})

const rows = computed(() => props.segments.map((segment, index) => {
  const shade = shades[Math.min(index, shades.length - 1)]
  return {
    ...segment,
    tokens: Number.isFinite(segment.tokens) ? Math.max(0, segment.tokens) : 0,
    // Translucent, like upstream: the bar's layers composite over one another.
    color: shade === 100
      ? 'var(--beui-primary)'
      : `color-mix(in oklab, var(--beui-primary) ${shade}%, transparent)`,
  }
}))
const limit = computed(() => Number.isFinite(props.limit) ? Math.max(0, props.limit) : 0)
const used = computed(() => rows.value.reduce((sum, segment) => sum + segment.tokens, 0))
const share = computed(() => limit.value > 0 ? Math.min(1, used.value / limit.value) : 0)
const percent = computed(() => Math.round(share.value * 100))
const level = computed(() => percent.value >= props.dangerAt * 100 ? 'danger' : percent.value >= props.warnAt * 100 ? 'warning' : 'normal')
/** Where each segment ends along the bar, 0 to 1. */
const ends = computed(() => {
  let running = 0
  return rows.value.map(segment => {
    running += segment.tokens
    return limit.value > 0 ? Math.min(1, running / limit.value) : 0
  })
})
/** Later segments paint first, so every earlier layer covers up to its own end. */
const fills = computed(() => rows.value.map((segment, index) => ({ segment, index })).reverse())
const t = (key: keyof ContextMeterMessages, values: Record<string, string | number> = {}) =>
  (props.labels?.[key] ?? contextMeterMessages[key]).replace(/\{(\w+)\}/g, (match, name) => String(values[name] ?? match))

const announcement = shallowRef('')
watch(level, (next, previous) => {
  announcement.value = next === 'danger' || (next === 'warning' && previous === 'normal')
    ? t('warningReached', { percent: percent.value })
    : ''
})
</script>

<template>
  <div ref="root" class="be-context-meter" :data-side="side" :data-align="align" :data-level="level">
    <motion.div class="be-context-surface" :class="{ expanded: open }"
      :layout="animateLayout" :layout-dependency="open" :transition="{ layout: morph }"
      :style="{ borderRadius: '16px' }">
      <motion.button type="button" class="be-context-trigger" :aria-expanded="open" :aria-controls="panelId"
        :aria-label="open ? t('collapse') : t('trigger', { percent, used: formatTokens(used), limit: formatTokens(limit) })"
        :layout="animateLayout ? 'position' : false" :layout-dependency="open" :transition="{ layout: morph }"
        @click="toggle($event.detail === 0)">
        <svg class="be-context-ring" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
          <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" stroke-width="2" opacity=".2" />
          <motion.circle v-show="share > 0" class="be-context-arc" tabindex="-1" cx="8" cy="8" r="7" fill="none" stroke="currentColor" stroke-width="2"
            stroke-linecap="round" pathLength="1" stroke-dasharray="1" :initial="false"
            :animate="{ strokeDashoffset: 1 - share }" :transition="fill" />
        </svg>
        <span class="be-context-percent">{{ percent }}%</span>
        <svg v-if="open" class="be-context-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </motion.button>

      <div :id="panelId" ref="details" :inert="!open">
        <AnimatePresence :initial="false">
          <motion.div v-if="open" class="be-context-content" :variants="LIST"
            :initial="animateContent ? 'hidden' : false" :animate="'show'"
            :exit="{ opacity: 0 }" :transition="{ layout: morph, opacity: CONTENT_OUT }">
            <motion.div :variants="ITEM" class="be-context-total">
              <p class="be-context-total-copy">
                <AnimatedNumber v-if="animateContent" :value="used" :format="tokens => formatTokens(Math.round(tokens))"
                  :duration="0.6" :start-on-view="false" class="be-context-count" />
                <span v-else class="be-context-count">{{ formatTokens(used) }}</span>
                <span>{{ t('tokens', { limit: formatTokens(limit) }) }}</span>
              </p>
              <Tooltip v-if="onCompact" :content="t(compacting ? 'compacting' : 'compact')">
                <button type="button" class="be-context-compact" :disabled="compacting" :aria-busy="compacting"
                  :aria-label="t(compacting ? 'compacting' : 'compact')" @click="onCompact()">
                  <svg v-if="compacting" class="be-context-spinner" width="16" height="16" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-6.219-8.56" /></svg>
                  <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 15 6 6m-6-6v4.8m0-4.8h4.8" /><path d="M9 19.8V15m0 0H4.2M9 15l-6 6" /><path d="M15 4.2V9m0 0h4.8M15 9l6-6" /><path d="M9 4.2V9m0 0H4.2M9 9 3 3" /></svg>
                </button>
              </Tooltip>
            </motion.div>
            <motion.div :variants="ITEM" aria-hidden="true" class="be-context-bar">
              <motion.span v-for="{ segment, index } in fills" :key="`fill-${segment.key}`" class="be-context-fill"
                :style="{ backgroundColor: segment.color, transformOrigin: 'left' }"
                :initial="springIn ? { scaleX: 0 } : false" :animate="{ scaleX: ends[index] }"
                :transition="{ ...fill, delay: delayFor(index) }" @animation-complete="onBarDone(index)" />
              <motion.span v-for="(segment, index) in rows" :key="`edge-${segment.key}`" class="be-context-edge"
                :initial="springIn ? { x: '0%' } : false" :animate="{ x: `${ends[index] * 100}%` }"
                :transition="{ ...fill, delay: delayFor(index) }"><span /></motion.span>
            </motion.div>
            <ul class="be-context-list">
              <motion.li v-for="segment in rows" :key="segment.key" :variants="ITEM">
                <span aria-hidden="true" class="be-context-dot" :style="{ backgroundColor: segment.color }" />
                <span class="be-context-name">{{ segment.label }}</span>
                <span>{{ formatTokens(segment.tokens) }}</span>
                <span class="be-context-percent">{{ limit > 0 ? Math.round(segment.tokens / limit * 100) : 0 }}%</span>
              </motion.li>
              <motion.li :variants="ITEM">
                <span aria-hidden="true" class="be-context-dot free" />
                <span class="be-context-name free">{{ t('free') }}</span>
                <span>{{ formatTokens(Math.max(0, limit - used)) }}</span>
                <span class="be-context-percent">{{ 100 - percent }}%</span>
              </motion.li>
            </ul>
            <motion.p v-if="level !== 'normal'" :variants="ITEM" class="be-context-warning">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" /><path d="M12 9v4" /><path d="M12 17h.01" />
              </svg>
              {{ t(level) }}
            </motion.p>
          </motion.div>
        </AnimatePresence>
      </div>
    </motion.div>
    <span class="be-context-sr" aria-live="polite">{{ announcement }}</span>
  </div>
</template>

<style scoped>
.be-context-meter {
  --meter-accent: var(--beui-primary);
  position: relative; display: inline-flex; width: calc(2.75rem + 4ch); height: 2rem;
  font-size: .75rem; line-height: 1rem; color: var(--beui-foreground);
}
.be-context-meter[data-level=warning] { --meter-accent: var(--beui-warning, #a05806); }
:global(:is(.dark, [data-beui-theme='dark']) .be-context-meter[data-level=warning]) {
  --meter-accent: var(--beui-warning, #fbbf24);
}
.be-context-meter[data-level=danger] { --meter-accent: var(--beui-destructive); }
.be-context-surface {
  position: absolute; inset-inline-start: 0; top: 0; z-index: 1; display: flex; flex-direction: column;
  box-sizing: border-box; min-width: 100%; border: 1px solid var(--beui-border);
  background: var(--beui-background); overflow: hidden;
}
[data-side=top] > .be-context-surface { top: auto; bottom: 0; flex-direction: column-reverse; }
[data-align=end] > .be-context-surface { inset-inline-start: auto; inset-inline-end: 0; }
.be-context-surface.expanded { width: min(18rem, calc(100vw - 2rem)); z-index: 30; }
.be-context-trigger {
  box-sizing: border-box; display: flex; align-items: center; gap: .375rem; min-height: calc(2rem - 2px);
  border: 0; padding: 0 .75rem 0 .5rem; background: transparent; color: inherit;
  font: inherit; font-weight: 500; text-align: inherit; cursor: pointer;
}
[data-align=end] .be-context-trigger { justify-content: flex-end; }
/* The pill's height includes its border; the panel's header sits inside the panel border, as upstream. */
.be-context-surface.expanded .be-context-trigger { min-height: 2rem; }
.be-context-surface:not(.expanded) .be-context-trigger:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--beui-ring); }
.be-context-surface.expanded .be-context-trigger:focus-visible { outline: none; background: color-mix(in srgb, var(--beui-muted) 60%, transparent); }
.be-context-compact:focus-visible { outline: 2px solid var(--beui-ring); outline-offset: -2px; }
@media (hover: hover) {
  .be-context-surface:not(.expanded) .be-context-trigger:hover { background: color-mix(in srgb, var(--beui-muted) 60%, transparent); }
  .be-context-compact:hover { background: var(--beui-muted); color: var(--beui-foreground); }
}
.be-context-ring { flex: none; color: var(--meter-accent); transform: rotate(-90deg); }
.be-context-percent { width: 4ch; text-align: end; flex: none; font-variant-numeric: tabular-nums; }
.be-context-chevron { margin-inline-start: auto; color: var(--beui-muted-foreground); }
[data-align=end] .be-context-chevron { order: -1; margin-inline: 0 auto; }
[data-side=bottom] .be-context-chevron { transform: rotate(180deg); }
.be-context-content { padding: .25rem .75rem .75rem; }
.be-context-total { display: flex; min-height: 1.75rem; align-items: baseline; gap: .5rem; }
.be-context-total-copy { display: flex; min-width: 0; flex: 1; align-items: baseline; gap: .375rem; margin: 0; color: var(--beui-muted-foreground); }
.be-context-count { color: var(--beui-foreground); font-size: 1.25rem; line-height: 1.75rem; font-weight: 600; letter-spacing: -.025em; font-variant-numeric: tabular-nums; }
.be-context-compact {
  align-self: center; display: grid; flex: none; width: 1.75rem; height: 1.75rem; place-items: center;
  margin-inline-start: auto; padding: 0; border: 0; border-radius: 50%; background: transparent; color: var(--beui-muted-foreground); cursor: pointer;
  transition: background-color .15s, color .15s;
}
.be-context-meter[data-level=warning] .be-context-compact { color: var(--beui-warning, #a05806); }
:global(:is(.dark, [data-beui-theme='dark']) .be-context-meter[data-level=warning] .be-context-compact) { color: var(--beui-warning, #fbbf24); }
.be-context-meter[data-level=danger] .be-context-compact { color: var(--beui-destructive); }
.be-context-compact:disabled { pointer-events: none; cursor: default; }
.be-context-bar { position: relative; height: .5rem; margin-top: .5rem; overflow: hidden; border-radius: 9999px; background: var(--beui-muted); pointer-events: none; }
.be-context-fill { position: absolute; inset: 0; transform-origin: left; }
.be-context-edge { position: absolute; inset: 0; }
.be-context-edge > span { position: absolute; inset-block: 0; left: -1px; width: 2px; background: var(--beui-background); }
.be-context-list { display: grid; gap: .375rem; padding: 0; margin: .75rem 0 0; list-style: none; }
.be-context-list li { display: flex; align-items: center; gap: .5rem; color: var(--beui-muted-foreground); font-variant-numeric: tabular-nums; }
.be-context-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--beui-foreground); }
.be-context-name.free { color: inherit; }
.be-context-dot { box-sizing: border-box; width: .5rem; height: .5rem; flex: none; border-radius: 50%; }
.be-context-dot.free { border: 1px solid var(--beui-border); }
.be-context-warning { display: flex; align-items: flex-start; gap: .375rem; margin: .75rem 0 0; color: var(--meter-accent); }
.be-context-warning svg { flex: none; margin-top: 1px; }
.be-context-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
@media (prefers-reduced-motion: no-preference) {
  .be-context-spinner { animation: be-context-spin .8s linear infinite; }
}
@keyframes be-context-spin { to { transform: rotate(360deg); } }
</style>
