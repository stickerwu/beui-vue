<script lang="ts">
export type { ShareAction } from './share-parts'

/** English defaults. Override per instance with `labels`. */
export const shareButtonMessages = {
  share: 'Share',
  close: 'Close',
  copy: 'Copy link',
  copied: 'Copied',
  email: 'Email',
  message: 'Message',
}
export type ShareButtonMessages = typeof shareButtonMessages
</script>

<script setup lang="ts">
/**
 * A share button that fans out. Pressing it turns the share icon into a close mark and springs the
 * actions out of it on an arc, one after another; hovering one lifts it and shows its name. Choosing
 * one turns its bubble into a check, then the fan folds back into the button. What an action does is
 * up to `onAction`; the button itself shares nothing.
 */
import { AnimatePresence, motion } from 'motion-v'
import { computed, onBeforeUnmount, shallowRef, useTemplateRef, watch } from 'vue'
import { useDismiss } from '../core/dismiss'
import { easeOut, pressSpring } from '../core/motion'
import { useMountedMedia } from '../core/mounted-media'
import { useReducedMotion } from '../core/reduced-motion'
import { openSound } from '../sounds/open'
import { closeSound } from '../sounds/close'
import { successSound } from '../sounds/success'
import { useSound } from '../sounds/use-sound'
import ShareBubble from './ShareBubble.vue'
import { ShareLinkIcon, ShareMailIcon, ShareMessageIcon, type ShareAction } from './share-parts'

const props = defineProps<{
  /** Play open, dismiss and successful share sounds. Default: false. */
  sound?: boolean
  /** Replace the default copy link, email and message actions. */
  actions?: ShareAction[]
  /**
   * Called with the action's id. The button does no sharing of its own: copy the link, open a
   * composer or call your API here. Return a promise to show the check once it settles; if it
   * rejects, the fan stays open.
   */
  onAction?: (id: string) => unknown
  /** Override any built-in string, e.g. for translation. */
  labels?: Partial<ShareButtonMessages>
}>()

const HOME = { duration: 0.18, ease: easeOut } as const
const DONE_MS = 1000

const reduce = useReducedMotion()
const soundOptions = { enabled: () => props.sound === true }
const playOpen = useSound(openSound, soundOptions)
const playClose = useSound(closeSound, soundOptions)
const playDone = useSound(successSound, soundOptions)
const canHover = useMountedMedia('(hover: hover) and (pointer: fine)')
const strings = computed(() => ({ ...shareButtonMessages, ...props.labels }))
const open = shallowRef(false)
const active = shallowRef<string | null>(null)
const done = shallowRef<string | null>(null)

const actions = computed<ShareAction[]>(() => props.actions ?? [
  { id: 'copy', label: strings.value.copy, doneLabel: strings.value.copied, icon: ShareLinkIcon },
  { id: 'email', label: strings.value.email, icon: ShareMailIcon },
  { id: 'message', label: strings.value.message, icon: ShareMessageIcon },
])
// Emptied on close, so every bubble leaves through the exit of its own.
const fan = computed(() => (open.value ? actions.value : []))

const root = useTemplateRef<HTMLElement>('root')
const trigger = useTemplateRef<{ $el?: HTMLElement } | HTMLElement>('trigger')

// The bubbles that still take input, in fan order: one flying home is inert.
const bubbles = () =>
  Array.from(root.value?.querySelectorAll<HTMLButtonElement>('button[data-share-action]:not([inert])') ?? [])

let timer: ReturnType<typeof setTimeout> | undefined
let gone = false
let session = 0
onBeforeUnmount(() => {
  gone = true
  clearTimeout(timer)
})

// Opening by keyboard moves focus to the first action; closing returns it.
let focusOnOpen = false
watch(open, (isOpen) => {
  if (!isOpen || !focusOnOpen) return
  focusOnOpen = false
  bubbles()[0]?.focus()
}, { flush: 'post' })

function close() {
  session++
  const el = trigger.value && '$el' in trigger.value ? trigger.value.$el : trigger.value
  if (root.value?.contains(document.activeElement)) (el as HTMLElement | null | undefined)?.focus()
  clearTimeout(timer)
  open.value = false
  active.value = null
  done.value = null
}
// Closing by hand; the close after a finished action follows its own done state.
function dismiss() {
  if (!open.value) return
  playClose()
  close()
}
// Escape and a press outside close it, through the shared layer stack.
useDismiss(open, dismiss, root)

function toggle() {
  if (open.value) return dismiss()
  playOpen()
  open.value = true
}

async function run(action: ShareAction) {
  if (!open.value) return
  const actionSession = session
  try {
    await props.onAction?.(action.id)
  } catch {
    return
  }
  // Reopening the menu does not make an old action part of the new session.
  if (gone || !open.value || actionSession !== session) return
  playDone()
  done.value = action.id
  active.value = action.id
  // Another action finishing before this wait is over restarts it; the old timer must not fold the
  // fan early or outlive the component.
  clearTimeout(timer)
  timer = setTimeout(close, DONE_MS)
}

// Arrow keys walk the fan, wrapping at either end.
function onBubbleKeydown(event: KeyboardEvent) {
  const list = bubbles()
  const index = list.indexOf(document.activeElement as HTMLButtonElement)
  const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
  if (!step || index === -1) return
  event.preventDefault()
  list[(index + step + list.length) % list.length]?.focus()
}
function onTriggerKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter' || event.key === ' ') focusOnOpen = !open.value
}

const markMotion = computed(() => ({
  initial: { opacity: 0, rotate: reduce.value ? 0 : open.value ? -90 : 90, scale: reduce.value ? 1 : 0.6 },
  animate: { opacity: 1, rotate: 0, scale: 1 },
  exit: { opacity: 0, rotate: reduce.value ? 0 : open.value ? 90 : -90, scale: reduce.value ? 1 : 0.6, transition: HOME },
  transition: pressSpring,
}))
</script>

<template>
  <div ref="root" class="be-share">
    <AnimatePresence>
      <ShareBubble
        v-for="(action, index) in fan"
        :key="action.id"
        :action="action"
        :index="index"
        :count="fan.length"
        :lifted="active === action.id"
        :finished="done === action.id"
        :any-active="active !== null"
        @click="run(action)"
        @keydown="onBubbleKeydown"
        @pointerenter="canHover && (active = action.id)"
        @pointerleave="!done && (active = null)"
        @focus="active = action.id"
        @blur="!done && active === action.id && (active = null)"
      />
    </AnimatePresence>

    <motion.button
      ref="trigger"
      type="button"
      class="be-share-trigger"
      :class="open ? 'be-share-trigger-open' : 'be-share-trigger-closed'"
      :aria-expanded="open"
      :aria-label="open ? strings.close : strings.share"
      :while-press="reduce ? undefined : { scale: 0.92 }"
      :transition="pressSpring"
      @click="toggle"
      @keydown="onTriggerKeydown"
    >
      <!-- The share mark turns a quarter as it gives way to the close mark. -->
      <AnimatePresence :initial="false" mode="popLayout">
        <motion.span :key="open ? 'close' : 'share'" aria-hidden="true" class="be-share-mark" v-bind="markMotion">
          <svg v-if="open" class="be-share-icon" viewBox="0 0 24 24"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
          <svg v-else class="be-share-icon" viewBox="0 0 24 24"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><line x1="8.59" x2="15.42" y1="13.51" y2="17.49" /><line x1="15.41" x2="8.59" y1="6.51" y2="10.49" /></svg>
        </motion.span>
      </AnimatePresence>
    </motion.button>
  </div>
</template>

<style scoped>
.be-share { position: relative; display: inline-flex; }
.be-share-trigger { position: relative; z-index: 20; box-sizing: border-box; display: inline-flex; width: 2.5rem; height: 2.5rem; align-items: center; justify-content: center; margin: 0; padding: 0; border: 1px solid transparent; border-radius: 9999px; font: inherit; outline: none; cursor: pointer; transition: color .2s cubic-bezier(.4, 0, .2, 1), background-color .2s cubic-bezier(.4, 0, .2, 1), border-color .2s cubic-bezier(.4, 0, .2, 1); }
.be-share-trigger:focus-visible { box-shadow: 0 0 0 2px color-mix(in oklab, var(--beui-ring) 50%, transparent); }
.be-share-trigger-open { border-color: var(--beui-border); background: var(--beui-muted); color: var(--beui-foreground); }
.be-share-trigger-closed { border-color: var(--beui-primary); background: var(--beui-primary); color: var(--beui-primary-foreground); }
.be-share-mark { display: inline-flex; }
.be-share-icon { width: 1rem; height: 1rem; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
@media (hover: hover) {
  .be-share-trigger-closed:hover { background: color-mix(in oklab, var(--beui-primary) 90%, transparent); }
}
</style>
