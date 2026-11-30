<script lang="ts">
/** English defaults. Override per instance with `labels`. */
export const deleteButtonMessages = {
  delete: 'Delete',
  confirm: 'Confirm delete',
  cancel: 'Cancel',
  deleting: 'Deleting',
  deleted: 'Deleted',
}
export type DeleteButtonMessages = typeof deleteButtonMessages
</script>

<script setup lang="ts">
/**
 * A delete that asks first. The bin opens into a cross and a tick; the tick turns it into a spinner
 * while the delete runs, then a drawn check with Deleted, before the bin comes back. The cross,
 * Escape or moving focus away cancels. One pill springs to fit each step.
 */
import { AnimatePresence, motion } from 'motion-v'
import { computed, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch, type ComponentPublicInstance } from 'vue'
import { easeOut, swapSpring } from '../core/motion'
import { useReducedMotion } from '../core/reduced-motion'
import { tapSound } from '../sounds/tap'
import { closeSound } from '../sounds/close'
import { deleteSound } from '../sounds/delete'
import { useSound } from '../sounds/use-sound'

type Phase = 'idle' | 'confirm' | 'deleting' | 'deleted'

const props = withDefaults(defineProps<{
  /** Play feedback on arming, cancelling and successful deletion. Default: false. */
  sound?: boolean
  /**
   * Runs when the delete is confirmed. Return a promise to keep the spinner up until it settles; if
   * it rejects, the button goes back to the bin.
   */
  onDelete?: () => unknown
  /** Disable the bin button and dim the control. Default: false */
  disabled?: boolean
  /** Override any built-in string, e.g. for translation. */
  labels?: Partial<DeleteButtonMessages>
}>(), { disabled: false })

// Without a promise, the spinner still shows long enough to read.
const DELETING_MS = 900
// Deleted holds before the bin comes back.
const DELETED_MS = 1500

const EXIT = { duration: 0.12, ease: easeOut } as const
const FADE_IN = { duration: 0.12, ease: easeOut } as const
const DRAW = { duration: 0.3, ease: easeOut, delay: 0.08 } as const
// One turn per 0.8s, evenly: a spinner should never ease.
const SPIN = { duration: 0.8, ease: 'linear', repeat: Number.POSITIVE_INFINITY } as const
// The pair opens out from the centre, where the bin was.
const SPREAD = 10

const reduce = useReducedMotion()
const soundOptions = { enabled: () => props.sound === true }
const playArm = useSound(tapSound, soundOptions)
const playCancel = useSound(closeSound, soundOptions)
const playDeleted = useSound(deleteSound, soundOptions)
const strings = computed(() => ({ ...deleteButtonMessages, ...props.labels }))
const phase = shallowRef<Phase>('idle')
const pill = useTemplateRef<ComponentPublicInstance>('pill')

const elementOf = (node: unknown): HTMLElement | null => {
  const el = (node as { $el?: unknown } | null)?.$el ?? node
  return el instanceof HTMLElement ? el : null
}

// The pill springs to the width of the step on show, measured from it. A leaving step keeps its
// place until it has gone, so only a node that arrives counts as the current face.
const width = shallowRef<number>()
let face: HTMLElement | null = null
const setFace = (node: unknown) => {
  const el = elementOf(node)
  if (el) face = el
}
function measure() {
  const next = face?.offsetWidth
  if (next && next !== width.value) width.value = next
}
onMounted(() => {
  measure()
  // A label measured with the fallback font is too narrow once the web font is in.
  void document.fonts?.ready.then(measure)
})
watch([phase, strings], measure, { flush: 'post' })

// Focus follows the step a press swapped in, so keyboard users never lose their place: the cross
// (the safe choice) when asked, the bin after.
let bin: HTMLElement | null = null
let cancelButton: HTMLElement | null = null
// The bin is also the current face while it shows.
const setBin = (node: unknown) => {
  bin = elementOf(node)
  setFace(node)
}
const setCancel = (node: unknown) => { cancelButton = elementOf(node) }
let moveFocus = false
watch(phase, (next) => {
  if (!moveFocus) return
  if (next === 'confirm') cancelButton?.focus()
  if (next === 'idle') bin?.focus()
  if (next === 'confirm' || next === 'idle') moveFocus = false
}, { flush: 'post' })

// Deleted holds a beat, then the bin comes back.
watch(phase, (next, _, onCleanup) => {
  if (next !== 'deleted') return
  const id = setTimeout(() => { phase.value = 'idle' }, DELETED_MS)
  onCleanup(() => clearTimeout(id))
})

function go(next: Phase) {
  // Only carry focus along when it is already in the pill, so a click from code (an autoplaying
  // demo, say) never pulls focus across the page.
  moveFocus = Boolean(elementOf(pill.value)?.contains(document.activeElement))
  phase.value = next
}

function arm() {
  if (props.disabled || phase.value !== 'idle') return
  playArm()
  go('confirm')
}
function cancel() {
  if (phase.value !== 'confirm') return
  playCancel()
  go('idle')
}

let settleTimer: ReturnType<typeof setTimeout> | undefined
let gone = false
onBeforeUnmount(() => {
  gone = true
  clearTimeout(settleTimer)
})

async function confirmDelete() {
  // The tick stays on screen for a moment while it leaves, and a double press must not run a second
  // delete: only the step that asks can confirm.
  if (props.disabled || phase.value !== 'confirm') return
  // Keep focus in the pill while the spinner and check show.
  const root = elementOf(pill.value)
  if (root?.contains(document.activeElement)) root.focus()
  phase.value = 'deleting'
  const started = Date.now()
  try {
    await props.onDelete?.()
  } catch {
    if (!gone) go('idle')
    return
  }
  if (gone) return
  const wait = Math.max(0, DELETING_MS - (Date.now() - started))
  settleTimer = setTimeout(() => {
    phase.value = 'deleted'
    playDeleted()
  }, wait)
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && phase.value === 'confirm') cancel()
}
function onFocusout(event: FocusEvent) {
  // Cancel when focus leaves the pill while it is asking.
  if (phase.value === 'confirm' && !(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null)) {
    playCancel()
    phase.value = 'idle'
  }
}

const blur = computed(() => reduce.value ? 'blur(0px)' : 'blur(3px)')
const faceMotion = computed(() => ({
  initial: { opacity: 0, scale: reduce.value ? 1 : 0.8, filter: blur.value },
  animate: { opacity: 1, scale: 1, filter: 'blur(0px)' },
  exit: { opacity: 0, scale: reduce.value ? 1 : 0.8, filter: blur.value, transition: EXIT },
  transition: { ...swapSpring, opacity: FADE_IN },
}))
const side = (offset: number) => ({
  initial: { opacity: 0, x: reduce.value ? 0 : offset, scale: reduce.value ? 1 : 0.6 },
  animate: { opacity: 1, x: 0, scale: 1 },
  exit: { opacity: 0, x: reduce.value ? 0 : offset, scale: reduce.value ? 1 : 0.6, transition: EXIT },
  transition: { ...swapSpring, opacity: FADE_IN },
})
</script>
<template>
  <!-- Focus can rest on the pill itself while the spinner shows. -->
  <motion.div
    ref="pill"
    tabindex="-1"
    class="be-delete"
    :class="{ 'be-delete-disabled': disabled }"
    :initial="false"
    :animate="width ? { width } : undefined"
    :transition="reduce ? { duration: 0 } : swapSpring"
    @keydown="onKeydown"
    @focusout="onFocusout"
  >
    <AnimatePresence :initial="false" mode="popLayout">
      <motion.button
        v-if="phase === 'idle'"
        key="idle"
        :ref="setBin"
        type="button"
        class="be-delete-bin"
        :disabled="disabled"
        :aria-label="strings.delete"
        :while-press="reduce ? undefined : { scale: 0.9 }"
        v-bind="faceMotion"
        @click="arm"
      >
        <svg class="be-delete-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 11v6" /><path d="M14 11v6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" /><path d="M3 6h18" /><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg>
      </motion.button>
      <!-- Pressing either button keeps focus where it is, so the blur that cancels never fires between the press and the click. -->
      <motion.div v-else-if="phase === 'confirm'" key="confirm" :ref="setFace" class="be-delete-confirm" @pointerdown.prevent>
        <motion.button
          :ref="setCancel"
          type="button"
          class="be-delete-round be-delete-cancel"
          :aria-label="strings.cancel"
          v-bind="side(SPREAD)"
          @click="cancel"
        >
          <svg class="be-delete-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
        </motion.button>
        <motion.button
          type="button"
          class="be-delete-round be-delete-ok"
          :aria-label="strings.confirm"
          v-bind="side(-SPREAD)"
          @click="confirmDelete"
        >
          <svg class="be-delete-icon be-delete-bold" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
        </motion.button>
      </motion.div>
      <motion.span
        v-else-if="phase === 'deleting'"
        key="deleting"
        :ref="setFace"
        role="status"
        class="be-delete-deleting"
        :aria-label="strings.deleting"
        v-bind="faceMotion"
      >
        <motion.svg
          class="be-delete-icon be-delete-bold"
          viewBox="0 0 24 24"
          aria-hidden="true"
          :animate="reduce ? undefined : { rotate: 360 }"
          :transition="SPIN"
        >
          <circle cx="12" cy="12" r="8" class="be-delete-track" />
          <path d="M12 4a8 8 0 0 1 8 8" />
        </motion.svg>
      </motion.span>
      <motion.span v-else key="deleted" :ref="setFace" role="status" class="be-delete-deleted" v-bind="faceMotion">
        <svg class="be-delete-icon be-delete-done" viewBox="0 0 24 24" aria-hidden="true">
          <motion.path
            d="M4.5 12.5l5 5L19.5 7"
            :initial="{ pathLength: reduce ? 1 : 0 }"
            :animate="{ pathLength: 1 }"
            :transition="reduce ? { duration: 0 } : DRAW"
          />
        </svg>
        {{ strings.deleted }}
      </motion.span>
    </AnimatePresence>
  </motion.div>
</template>

<style scoped>
.be-delete { position: relative; box-sizing: border-box; display: inline-flex; height: 2.25rem; align-items: center; justify-content: center; overflow: hidden; border: 1px solid var(--beui-border); border-radius: 9999px; background: var(--beui-background); color: var(--beui-foreground); font-size: .875rem; line-height: 1.25rem; font-weight: 500; outline: none; }
.be-delete-disabled { pointer-events: none; opacity: .5; }
/* A reset the classes below can override: it adds no specificity of its own. */
:where(.be-delete) :where(button) { margin: 0; padding: 0; border: 0; background: none; color: inherit; font: inherit; outline: none; }
:where(.be-delete) :where(button:not(:disabled)) { cursor: pointer; }
.be-delete-icon { width: 1rem; height: 1rem; flex-shrink: 0; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.be-delete-bold { stroke-width: 2.5; }
.be-delete-bin, .be-delete-deleting { box-sizing: border-box; display: inline-flex; width: 2.25rem; height: 2.25rem; flex-shrink: 0; align-items: center; justify-content: center; }
.be-delete-bin { border-radius: 9999px; color: var(--beui-muted-foreground); transition: color .15s cubic-bezier(.4, 0, .2, 1); }
.be-delete-bin:focus-visible { box-shadow: inset 0 0 0 2px color-mix(in oklab, var(--beui-ring) 50%, transparent); }
.be-delete-confirm { display: flex; flex-shrink: 0; align-items: center; gap: .25rem; padding: 0 .25rem; }
.be-delete-round { box-sizing: border-box; display: inline-flex; width: 1.75rem; height: 1.75rem; flex-shrink: 0; align-items: center; justify-content: center; border-radius: 9999px; transition: color .15s cubic-bezier(.4, 0, .2, 1), background-color .15s cubic-bezier(.4, 0, .2, 1); }
.be-delete-round:focus-visible { box-shadow: 0 0 0 2px color-mix(in oklab, var(--beui-ring) 50%, transparent); }
.be-delete-cancel { color: var(--beui-muted-foreground); }
.be-delete-ok { background: var(--beui-destructive); color: #fff; }
.be-delete-deleting { color: var(--beui-destructive); }
.be-delete-track { opacity: .25; }
.be-delete-deleted { box-sizing: border-box; display: inline-flex; height: 2.25rem; flex-shrink: 0; align-items: center; gap: .375rem; padding: 0 .875rem 0 .75rem; white-space: nowrap; color: var(--beui-muted-foreground); }
.be-delete-done { color: var(--beui-foreground); }
@media (hover: hover) {
  .be-delete-bin:hover { color: var(--beui-destructive); }
  .be-delete-cancel:hover { background: var(--beui-muted); color: var(--beui-foreground); }
  .be-delete-ok:hover { background: color-mix(in oklab, var(--beui-destructive) 90%, transparent); }
}
</style>
