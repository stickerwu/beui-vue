<script setup lang="ts">
import { computed, isVNode, type VNodeChild } from 'vue'
import Tooltip from '../controls/tooltip/Tooltip.vue'
import ToastSwap from './ToastSwap.vue'
import { ToastStatusIcon } from './toast-icon'
import { injectToastContext, textKey, ToastNode } from './toast-island'
import type { AnimatedToast, AnimatedToastAction, ToastClassNames } from './toasts'

// One toast: a 36px pill, or a small card when it has a description.
const props = defineProps<{ toast: AnimatedToast }>()
const ctx = injectToastContext()

const KINDS = ['cancel', 'action'] as const
type Kind = (typeof KINDS)[number]

const isAction = (value: unknown): value is AnimatedToastAction =>
  typeof value === 'object' && value !== null && !isVNode(value) && !Array.isArray(value) && 'label' in value

const status = computed(() => props.toast.status ?? 'neutral')
const customIcon = computed(() => ctx.icons?.[status.value] ?? props.toast.icon)
const slotIcon = computed(() => (customIcon.value === undefined ? ctx.renderIcon?.(props.toast, status.value) : undefined))
const hasIcon = computed(() => status.value !== 'neutral' || customIcon.value !== undefined || slotIcon.value !== undefined)
const card = computed(() => Boolean(props.toast.description))
const rich = computed(() => props.toast.richColors ?? ctx.richColors)
const dismissible = computed(() => props.toast.dismissible !== false && Boolean(ctx.dismiss))
const canClose = computed(() => (props.toast.closeButton ?? ctx.closeButton) && dismissible.value)
const trailing = computed(() => Boolean(props.toast.action || props.toast.cancel) || canClose.value)

/** The stack's classes for a slot, then this toast's own. */
const cls = (key: keyof ToastClassNames) => [ctx.classNames?.[key], props.toast.classNames?.[key]]

const actionOf = (kind: Kind) => {
  const value = props.toast[kind]
  return isAction(value) ? value : null
}
const nodeOf = (kind: Kind) => props.toast[kind] as VNodeChild

function press(kind: Kind, event: MouseEvent) {
  const button = actionOf(kind)
  if (!button) return
  button.onClick?.(props.toast, event)
  // An action can keep the toast open with preventDefault; cancel always closes.
  if (kind === 'action' && event.defaultPrevented) return
  if (dismissible.value) ctx.close(props.toast)
}
</script>

<template>
  <ToastNode v-if="toast.jsx !== undefined" :value="toast.jsx" />
  <ToastNode v-else-if="ctx.renderToast" :value="ctx.renderToast(toast)" />
  <div
    v-else
    class="be-toast"
    :class="[card ? 'be-toast-card' : 'be-toast-pill', cls('surface'), toast.className]"
    :data-status="status"
    :data-rich="rich || undefined"
    :data-icon="hasIcon || undefined"
    :data-trailing="trailing || undefined">
    <span v-if="hasIcon" class="be-toast-icon" :class="cls('iconWrap')" :data-status="status" :data-card="card || undefined">
      <ToastSwap :id="status" :reduce="ctx.reduce" flex>
        <ToastNode v-if="customIcon !== undefined" :value="customIcon" />
        <ToastNode v-else-if="slotIcon !== undefined" :value="slotIcon" />
        <ToastStatusIcon v-else :status="status" />
      </ToastSwap>
    </span>

    <div class="be-toast-content" :class="cls('content')">
      <span class="be-toast-title" :class="cls('title')">
        <ToastSwap :id="`${status}-${textKey(toast.title)}`" :reduce="ctx.reduce" clamp><ToastNode :value="toast.title" /></ToastSwap>
      </span>
      <span v-if="card" class="be-toast-description-line">
        <ToastSwap :id="`${status}-${textKey(toast.description)}`" :reduce="ctx.reduce">
          <span class="be-toast-description" :class="cls('description')"><ToastNode :value="toast.description" /></span>
        </ToastSwap>
      </span>
    </div>

    <span v-if="trailing" class="be-toast-actions">
      <template v-for="kind in KINDS" :key="kind">
        <template v-if="toast[kind]">
          <button
            v-if="actionOf(kind)"
            type="button"
            class="be-toast-button"
            :class="[`be-toast-${kind}`, cls(kind)]"
            @click="press(kind, $event)">
            <ToastNode :value="actionOf(kind)!.label" />
          </button>
          <ToastNode v-else :value="nodeOf(kind)" />
        </template>
      </template>
      <Tooltip v-if="canClose" :content="ctx.labels.dismiss" side="top">
        <button
          type="button"
          class="be-toast-close"
          :class="cls('close')"
          :aria-label="ctx.labels.dismiss"
          @click="ctx.close(toast)">
          <svg viewBox="0 0 24 24" class="be-toast-x" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M18 6 6 18" /><path d="m6 6 12 12" />
          </svg>
        </button>
      </Tooltip>
    </span>
  </div>
</template>

<style scoped>
/* The surface every toast and the stack's back layers share: the page colour,
   not the card fill, with the border doing the separation. */
.be-toast {
  display: flex; box-sizing: border-box; max-width: 100%;
  border: 1px solid var(--beui-border-strong); background: var(--beui-background); color: var(--beui-foreground);
}
/* One line: a 36px pill. A description makes it a small card instead. */
.be-toast-pill { height: 2.25rem; align-items: center; gap: .5rem; border-radius: 9999px; padding: 0 .875rem; }
.be-toast-pill[data-icon] { padding-left: .625rem; }
.be-toast-pill[data-trailing] { padding-right: .25rem; }
.be-toast-card { align-items: flex-start; gap: .5rem; border-radius: 1rem; padding: .625rem .875rem; }
.be-toast-card[data-icon] { padding-left: .75rem; }
.be-toast-card[data-trailing] { padding-right: .5rem; }

/* Rich colors tint the whole surface in the status colour, mixed into the page
   colour so it stays opaque over the back layers behind it. */
.be-toast[data-rich][data-status=success] { border-color: color-mix(in oklab, var(--be-toast-success) 30%, transparent); background: color-mix(in oklab, var(--be-toast-success) 12%, var(--beui-background)); }
.be-toast[data-rich][data-status=info] { border-color: color-mix(in oklab, var(--beui-primary) 30%, transparent); background: color-mix(in oklab, var(--beui-primary) 10%, var(--beui-background)); }
.be-toast[data-rich][data-status=warning] { border-color: color-mix(in oklab, var(--be-toast-warning) 35%, transparent); background: color-mix(in oklab, var(--be-toast-warning) 14%, var(--beui-background)); }
.be-toast[data-rich][data-status=error] { border-color: color-mix(in oklab, var(--beui-destructive) 30%, transparent); background: color-mix(in oklab, var(--beui-destructive) 10%, var(--beui-background)); }

.be-toast-icon { position: relative; display: flex; width: 1rem; height: 1rem; flex-shrink: 0; align-items: center; justify-content: center; color: var(--beui-muted-foreground); }
.be-toast-icon[data-card] { margin-top: 1px; }
.be-toast-icon[data-status=success] { color: var(--be-toast-success); }
.be-toast-icon[data-status=warning] { color: var(--be-toast-warning); }
.be-toast-icon[data-status=error] { color: var(--beui-destructive); }
.be-toast-icon[data-status=info] { color: var(--beui-primary); }
.be-toast-icon[data-status=loading] { color: var(--beui-foreground); }
@media (prefers-reduced-motion: no-preference) { .be-toast-spin { animation: be-toast-spin 1s linear infinite; } }
@keyframes be-toast-spin { to { transform: rotate(360deg); } }

.be-toast-content { display: flex; min-width: 0; flex: 1 1 auto; flex-direction: column; gap: .125rem; }
.be-toast-title { position: relative; display: block; min-width: 0; font-size: 13px; line-height: 18px; font-weight: 500; }
.be-toast-description-line { position: relative; display: block; }
.be-toast-description {
  display: -webkit-box; overflow: hidden; overflow-wrap: break-word;
  -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2;
  font-size: 13px; line-height: 18px; color: var(--beui-muted-foreground);
}

.be-toast-actions { display: flex; flex-shrink: 0; align-items: center; gap: .125rem; }
.be-toast-pill .be-toast-actions { margin-left: .125rem; }
.be-toast-card .be-toast-actions { align-self: center; }
.be-toast-button {
  display: inline-flex; height: 1.75rem; align-items: center; padding: 0 .75rem; border: 0; border-radius: 9999px; cursor: pointer;
  font: inherit; font-size: 13px; font-weight: 500; white-space: nowrap;
  transition: background-color .15s, color .15s;
}
.be-toast-action { background: color-mix(in oklab, var(--beui-primary) 10%, transparent); color: var(--beui-primary); }
.be-toast-action:hover { background: color-mix(in oklab, var(--beui-primary) 15%, transparent); }
.be-toast-cancel { background: transparent; color: var(--beui-muted-foreground); }
.be-toast-cancel:hover { background: color-mix(in oklab, var(--beui-foreground) 6%, transparent); color: var(--beui-foreground); }
.be-toast-button:focus-visible, .be-toast-close:focus-visible { outline: 2px solid var(--beui-ring); outline-offset: 1px; }
.be-toast-close {
  display: inline-flex; width: 1.75rem; height: 1.75rem; flex-shrink: 0; align-items: center; justify-content: center; padding: 0;
  border: 0; border-radius: 9999px; cursor: pointer; background: transparent; color: var(--beui-muted-foreground);
  transition: background-color .15s, color .15s;
}
.be-toast-close:hover { background: color-mix(in oklab, var(--beui-foreground) 6%, transparent); color: var(--beui-foreground); }
.be-toast-x { width: .875rem; height: .875rem; }
</style>
