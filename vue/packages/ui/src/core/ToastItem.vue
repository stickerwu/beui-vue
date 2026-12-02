<script setup lang="ts">
import { computed, h, type FunctionalComponent } from 'vue'
import Tooltip from '../controls/tooltip/Tooltip.vue'
import ToastSwap from './ToastSwap.vue'
import { injectToastContext, textKey, ToastContent } from './toast-island'
import type { AnimatedToast, ToastStatus } from './toasts'

// One toast's content: the pill, the card, or a row of the open list.
const props = withDefaults(defineProps<{
  toast: AnimatedToast
  /** The one-line pill: icon, title and a count of the others. No details. */
  compact?: boolean
  /** How many other toasts are waiting, shown as +N. */
  others?: number
}>(), { compact: false, others: 0 })

const ctx = injectToastContext()

// Lucide's own path data: the React original renders the icon components at
// 14px, so the shapes and stroke weight are kept exactly rather than redrawn.
const ICON_NODES: Record<ToastStatus, readonly (readonly [string, Record<string, string>])[]> = {
  neutral: [
    ['path', { d: 'M10.268 21a2 2 0 0 0 3.464 0' }],
    ['path', { d: 'M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326' }],
  ],
  info: [
    ['circle', { cx: '12', cy: '12', r: '10' }],
    ['path', { d: 'M12 16v-4' }],
    ['path', { d: 'M12 8h.01' }],
  ],
  loading: [['path', { d: 'M21 12a9 9 0 1 1-6.219-8.56' }]],
  success: [['path', { d: 'M20 6 9 17l-5-5' }]],
  error: [
    ['circle', { cx: '12', cy: '12', r: '10' }],
    ['line', { x1: '12', x2: '12', y1: '8', y2: '12' }],
    ['line', { x1: '12', x2: '12.01', y1: '16', y2: '16' }],
  ],
}

const StatusIcon: FunctionalComponent<{ status: ToastStatus }> = ({ status }) => h(
  'svg',
  {
    viewBox: '0 0 24 24',
    class: 'be-glyph',
    'aria-hidden': 'true',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': 2,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  },
  ICON_NODES[status].map(([tag, attrs]) => h(tag, attrs)),
)
StatusIcon.props = ['status']

const status = computed(() => props.toast.status ?? 'neutral')
const customIcon = computed(() => ctx.icons?.[status.value] ?? props.toast.icon)
const canDismiss = computed(() => props.toast.dismissible !== false && Boolean(ctx.dismiss))
// Truthiness, not presence: an empty description or a falsy action renders
// nothing, so the row keeps its compact centred layout.
const details = computed(() => !props.compact && Boolean(props.toast.description || props.toast.action))
const titleId = computed(() => `${status.value}-${textKey(props.toast.title)}`)
const descriptionId = computed(() => `${status.value}-${textKey(props.toast.description)}`)
</script>

<template>
  <ToastContent v-if="ctx.renderToast" :value="ctx.renderToast(toast)" />
  <div v-else :class="compact ? 'be-toast-pill' : 'be-toast-card'" :data-detail="details || undefined">
    <span class="be-toast-chip" :class="ctx.classNames?.iconWrap" :data-status="status">
      <ToastSwap :id="status" :reduce="ctx.reduce" flex>
        <span class="be-toast-glyph" :data-spin="status === 'loading' || undefined">
          <ToastContent v-if="customIcon !== undefined" :value="customIcon" />
          <ToastContent v-else-if="ctx.renderIcon" :value="ctx.renderIcon(toast, status)" />
          <StatusIcon v-else :status="status" />
        </span>
      </ToastSwap>
    </span>

    <template v-if="compact">
      <span class="be-toast-pill-title" :class="ctx.classNames?.title">
        <!-- The clamp sits on the block that holds the text: set on the outer
             span, it would clip the block child with no ellipsis. Two lines,
             like the description; break-words keeps a long key inside. -->
        <ToastSwap :id="titleId" :reduce="ctx.reduce" clamp><ToastContent :value="toast.title" /></ToastSwap>
      </span>
      <span v-if="others > 0" class="be-toast-count">
        <span aria-hidden="true">+{{ others }}</span>
        <span class="be-toast-sr">{{ ctx.labels.more(others) }}</span>
      </span>
    </template>

    <template v-else>
      <div class="be-toast-content" :class="ctx.classNames?.content">
        <!-- The count rides the title line, so the description keeps the full
             width and wraps the same whether the island is open or not. -->
        <div class="be-toast-head">
          <ToastSwap :id="titleId" :reduce="ctx.reduce">
            <span class="be-toast-title" :class="ctx.classNames?.title"><ToastContent :value="toast.title" /></span>
          </ToastSwap>
          <span v-if="others > 0" class="be-toast-count">
            <span aria-hidden="true">+{{ others }}</span>
            <span class="be-toast-sr">{{ ctx.labels.more(others) }}</span>
          </span>
        </div>
        <div v-if="toast.description" class="be-toast-description-line">
          <ToastSwap :id="descriptionId" :reduce="ctx.reduce">
            <span class="be-toast-description" :class="ctx.classNames?.description"><ToastContent :value="toast.description" /></span>
          </ToastSwap>
        </div>
        <button
          v-if="toast.action"
          type="button"
          class="be-toast-action"
          :class="ctx.classNames?.action"
          @click="toast.action?.onClick(toast)">
          <ToastContent :value="toast.action.label" />
        </button>
      </div>
      <Tooltip v-if="canDismiss" :content="ctx.labels.dismiss" side="top">
        <button
          type="button"
          class="be-toast-close"
          :class="ctx.classNames?.close"
          :aria-label="ctx.labels.dismiss"
          @click="ctx.dismiss?.(toast.id)">
          <svg viewBox="0 0 24 24" class="be-glyph" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M18 6 6 18" /><path d="m6 6 12 12" />
          </svg>
        </button>
      </Tooltip>
    </template>
  </div>
</template>

<style scoped>
.be-toast-pill { display: flex; min-height: 2.5rem; align-items: center; gap: .5rem; padding: .375rem .75rem .375rem .375rem; box-sizing: border-box; }
.be-toast-card { display: flex; align-items: center; gap: .75rem; padding: .75rem; }
.be-toast-card[data-detail] { align-items: flex-start; }

/* A foreground tint, not the muted token: muted is the card colour in dark mode. */
.be-toast-chip {
  position: relative; display: inline-flex; flex-shrink: 0; align-items: center; justify-content: center;
  width: 1.75rem; height: 1.75rem; border-radius: 9999px;
  background: color-mix(in oklab, var(--beui-foreground) 6%, transparent);
  color: var(--beui-muted-foreground);
}
.be-toast-card[data-detail] .be-toast-chip { margin-top: .125rem; }
/* The chip stays neutral; only the icon carries the status colour. */
.be-toast-chip:is([data-status=info], [data-status=loading]) { color: var(--beui-primary); }
.be-toast-chip[data-status=success] { color: oklch(59.6% 0.145 163.225); }
:global(.dark .be-toast-chip[data-status=success]) { color: oklch(76.5% 0.177 163.223); }
.be-toast-chip[data-status=error] { color: var(--beui-destructive); }
.be-toast-glyph { display: flex; }
@media (prefers-reduced-motion: no-preference) { .be-toast-glyph[data-spin] { animation: be-toast-spin 1s linear infinite; } }
@keyframes be-toast-spin { to { transform: rotate(360deg); } }
.be-glyph { width: .875rem; height: .875rem; }

.be-toast-pill-title {
  position: relative; min-width: 0; max-width: 15rem;
  font-size: .875rem; line-height: 1.25rem; font-weight: 500; color: var(--beui-foreground);
}
.be-toast-count {
  display: inline-flex; flex-shrink: 0; align-items: center; height: 1.25rem; padding: 0 .375rem; border-radius: 9999px;
  background: color-mix(in oklab, var(--beui-foreground) 6%, transparent);
  font-size: 11px; font-weight: 500; font-variant-numeric: tabular-nums; color: var(--beui-muted-foreground);
}
.be-toast-sr { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border-width: 0; }

.be-toast-content { position: relative; flex: 1 1 0%; min-width: 0; }
.be-toast-head { position: relative; display: flex; min-width: 0; align-items: flex-start; gap: .375rem; }
.be-toast-title {
  display: -webkit-box; overflow: hidden; overflow-wrap: break-word;
  -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2;
  font-size: .875rem; line-height: 1.25rem; font-weight: 500; color: var(--beui-foreground);
}
.be-toast-description-line { position: relative; }
.be-toast-description {
  display: block; overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2;
  margin-top: .125rem; font-size: .75rem; line-height: 1rem; color: var(--beui-muted-foreground);
}
.be-toast-action {
  display: inline-flex; align-items: center; height: 1.75rem; margin-top: .5rem; padding: 0 .75rem;
  border: 0; border-radius: 9999px; cursor: pointer;
  background: color-mix(in oklab, var(--beui-foreground) 6%, transparent);
  color: var(--beui-foreground); font: inherit; font-size: .75rem; line-height: 1rem; font-weight: 500;
  transition: background-color .15s, color .15s;
}
.be-toast-action:hover { background: color-mix(in oklab, var(--beui-foreground) 10%, transparent); }
.be-toast-close {
  display: inline-flex; flex-shrink: 0; align-items: center; justify-content: center;
  width: 1.75rem; height: 1.75rem; padding: 0; border: 0; border-radius: 9999px; cursor: pointer;
  background: transparent; color: var(--beui-muted-foreground);
  transition: background-color .15s, color .15s;
}
.be-toast-close:hover { background: color-mix(in oklab, var(--beui-foreground) 6%, transparent); color: var(--beui-foreground); }
</style>
