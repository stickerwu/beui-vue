<script setup lang="ts">
import { AnimatedToastStack, Toaster, toast, useAnimatedToastStack, type ToastInput, type ToastPosition } from 'beui-vue'
import { h, onBeforeUnmount, shallowRef } from 'vue'

const positions: ToastPosition[] = ['top-left', 'top-center', 'top-right', 'bottom-left', 'bottom-center', 'bottom-right']
const position = shallowRef<ToastPosition>('bottom-right')
// The stack below is driven by the hook; the global `toast()` calls further down
// show through their own <Toaster /> at the top, so the two never share a region.
const { toasts, showToast, updateToast, dismissToast, clearToasts, pause, resume } = useAnimatedToastStack({ defaultDuration: 3600, limit: 5 })
const timers = new Set<number>()
// Lucide's megaphone at 14px for neutral toasts, as the upstream preview passes.
const icons = { neutral: h('svg', { viewBox: '0 0 24 24', width: 14, height: 14, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, [
  h('path', { d: 'M11 6a13 13 0 0 0 8.4-2.8A1 1 0 0 1 21 4v12a1 1 0 0 1-1.6.8A13 13 0 0 0 11 14H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z' }),
  h('path', { d: 'M6 14a12 12 0 0 0 2.4 7.2 2 2 0 0 0 3.2-2.4A8 8 0 0 1 10 14' }),
  h('path', { d: 'M8 6v8' }),
]) }
const examples: (ToastInput & { label: string })[] = [
  { label: 'Title only', status: 'success', title: 'Saved', duration: 0 },
  { label: 'Promise', status: 'loading', title: 'Publishing component', description: 'Bundling source, preview, and registry metadata.', duration: 0 },
  { label: 'Success', status: 'success', title: 'Component published', description: 'Registry endpoint and raw source are available.' },
  { label: 'Error', status: 'error', title: 'Snapshot failed', description: 'Retry after the browser target settles.' },
]
// Lucide LoaderCircle, Check and X, the button icons upstream uses.
const glyphs = { loading: ['M21 12a9 9 0 1 1-6.219-8.56'], success: ['M20 6 9 17l-5-5'], error: ['M18 6 6 18', 'm6 6 12 12'] }
const glyph = (status: ToastInput['status']) => status === 'loading' ? glyphs.loading : status === 'success' ? glyphs.success : glyphs.error

function show(input: ToastInput) {
  const id = showToast(input)
  if (input.status !== 'loading') return
  const timer = window.setTimeout(() => {
    timers.delete(timer)
    updateToast(id, { status: 'success', title: 'Publish complete', description: 'Toast updated in-place from loading to success.', duration: 3200 })
  }, 1800)
  timers.add(timer)
}
function move(next: ToastPosition) {
  position.value = next
  showToast({ status: 'info', title: 'Position changed', description: `New toasts open from ${next}.` })
}

// The global API: no hook and no list, just `toast()` anywhere and one <Toaster />.
const wait = (ms: number) => new Promise<void>(resolve => {
  const timer = window.setTimeout(() => { timers.delete(timer); resolve() }, ms)
  timers.add(timer)
})
const globals: { label: string, run: () => void }[] = [
  { label: 'toast()', run: () => { toast('Link copied') } },
  { label: 'toast.warning', run: () => { toast.warning('Storage almost full', { description: 'Free up space before the next sync.' }) } },
  { label: 'Undo action', run: () => { toast('Moved 4 items to trash', { action: { label: 'Undo', onClick: () => { toast.success('Restored 4 items') } } }) } },
  { label: 'Confirm cancel', run: () => { toast('Delete this draft?', { duration: 8000, cancel: { label: 'Keep', onClick: () => {} }, action: { label: 'Delete', onClick: () => { toast('Draft deleted') } } }) } },
  { label: 'toast.promise', run: () => { toast.promise(wait(1600).then(() => 'beui.dev'), { loading: 'Publishing', success: site => `Published to ${site}`, error: 'Could not publish' }) } },
]
onBeforeUnmount(() => {
  for (const timer of timers) window.clearTimeout(timer)
  toast.dismiss()
})
</script>

<template>
  <div class="toast-demo">
    <AnimatedToastStack sound close-button :hotkey="['altKey', 'KeyN']" :toasts="toasts" :position="position" placement="fixed" :max-visible="4" :icons="icons" @dismiss="dismissToast" @pause="pause" @resume="resume" />
    <Toaster position="top-center" sound close-button :labels="{ region: 'Global notifications' }" />
    <div class="copy"><strong>Open a real toast</strong><p>Hover, focus or tap to expand the stack. Press Alt+N for local notifications or Alt+T for global notifications.</p></div>
    <div class="row">
      <button v-for="example in examples" :key="example.label" type="button" class="action" @click="show(example)">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path v-for="d in glyph(example.status)" :key="d" :d="d" /></svg>{{ example.label }}
      </button>
      <button type="button" class="clear" @click="clearToasts">Clear</button>
    </div>
    <div class="row" role="group" aria-label="Global toast()">
      <button v-for="item in globals" :key="item.label" type="button" class="action" @click="item.run">{{ item.label }}</button>
      <button type="button" class="clear" @click="toast.dismiss()">Dismiss all</button>
    </div>
    <div class="row edges" role="group" aria-label="Toast position">
      <button v-for="edge in positions" :key="edge" type="button" :aria-pressed="position === edge" @click="move(edge)">{{ edge }}</button>
    </div>
  </div>
</template>

<style scoped>
.toast-demo { min-height: 18rem; width: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1.5rem; }
.copy { display: flex; flex-direction: column; align-items: center; gap: .5rem; text-align: center; } .copy strong { display: block; font-size: .875rem; line-height: 1.25rem; font-weight: 500; color: var(--beui-foreground); }
.copy p { max-width: 24rem; margin: 0; padding: 0; font-size: .75rem; line-height: 1.25rem; color: var(--beui-muted-foreground); }
.row { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: .5rem; }
/* The upstream `press` utility: a 120ms scale on press. */
.row button { font: inherit; font-size: .75rem; line-height: 1rem; font-weight: 500; padding: 0 1rem; height: 2.25rem; border-radius: 999px; border: 0; cursor: pointer; transition: transform 120ms cubic-bezier(.16, 1, .3, 1), color .15s cubic-bezier(.4, 0, .2, 1), background-color .15s cubic-bezier(.4, 0, .2, 1), border-color .15s cubic-bezier(.4, 0, .2, 1); }
.row button:active { transform: scale(.97); }
.row .action { display: inline-flex; align-items: center; gap: .5rem; color: var(--beui-foreground); background: var(--beui-card); border: 1px solid var(--beui-border); }
.row .action:hover { border-color: var(--beui-border-strong); }
.action svg { width: 14px; height: 14px; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; fill: none; }
.clear { background: transparent; color: var(--beui-muted-foreground); }
.clear:hover { background: color-mix(in srgb, var(--beui-foreground) 6.5%, transparent); color: var(--beui-foreground); }
.edges { gap: .375rem; } .edges button { height: auto; padding: .25rem .625rem; font-size: 11px; line-height: inherit; color: var(--beui-muted-foreground); background: color-mix(in srgb, var(--beui-foreground) 4%, transparent); }
.edges button:hover { background: color-mix(in srgb, var(--beui-foreground) 8%, transparent); color: var(--beui-foreground); }
.edges button[aria-pressed=true] { background: var(--beui-primary); color: var(--beui-primary-foreground); }
.row button:focus-visible { outline: 2px solid var(--beui-ring); outline-offset: 2px; }
</style>
