<script lang="ts">
/** English defaults. Override per instance with `labels`. */
export const passwordRevealMessages = {
  password: 'Password',
  show: 'Show password',
  hide: 'Hide password',
}
export type PasswordRevealMessages = typeof passwordRevealMessages
</script>

<script setup lang="ts">
/**
 * A password input with a show and hide toggle. The eye morphs as it switches: hiding drops the upper
 * lid shut and fans out lashes, showing springs it open and the pupil pops back and glances at the
 * text. Revealing bursts each masked dot and bounces its letter in, left to right; hiding squashes
 * the letters back into dots right to left, a little faster. The animation plays on a layer over the
 * real input, so typing, the caret and selection keep working; any edit ends it at once. `class` and
 * `style` go to the wrapper, every other attribute (`name`, `id`, `placeholder`, `aria-*`, input
 * listeners) to the input.
 */
import { motion } from 'motion-v'
import { computed, nextTick, onBeforeUnmount, onMounted, shallowRef, useAttrs, useId, useTemplateRef, watch } from 'vue'
import Tooltip from '../controls/tooltip/Tooltip.vue'
import { pressSpring } from '../core/motion'
import { useReducedMotion } from '../core/reduced-motion'
import { useOpenState } from '../primitives/state'
import { revealSound } from '../sounds/reveal'
import { tapSound } from '../sounds/tap'
import { useSound } from '../sounds/use-sound'
import { useControlled } from './count-shared'
import PasswordRevealEye, { type CaretMove } from './PasswordRevealEye.vue'
import PasswordRevealRun, { type PasswordRun } from './PasswordRevealRun.vue'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
  /** Play a glassy reveal on show and a light tap on hide. Default: false. */
  sound?: boolean
  /** The password, for controlled use. */
  modelValue?: string
  /** The starting password when uncontrolled. Default: "" */
  defaultValue?: string
  /** Whether the password shows as plain text, for controlled use. */
  visible?: boolean
  /** Whether it starts shown when uncontrolled. Default: false */
  defaultVisible?: boolean
  /** Browser autofill hint for the input. Default: "current-password" */
  autoComplete?: string
  /** Classes for the input itself; `class` styles the outer wrapper. */
  inputClass?: string
  /** Stop the field and its toggle taking input. Default: false */
  disabled?: boolean
  /** Override any built-in string, e.g. for translation. */
  labels?: Partial<PasswordRevealMessages>
}>(), { modelValue: undefined, defaultValue: '', visible: undefined, defaultVisible: false, autoComplete: 'current-password', inputClass: undefined, disabled: false })
const emit = defineEmits<{
  /** Called with the new text on every edit. */
  'update:modelValue': [value: string]
  /** Called with the next state when the eye button is pressed. */
  'update:visible': [visible: boolean]
}>()

const attrs = useAttrs()
const t = computed(() => ({ ...passwordRevealMessages, ...props.labels }))
const reduce = useReducedMotion()
const soundOptions = { enabled: () => props.sound === true }
const playShow = useSound(revealSound, soundOptions)
const playHide = useSound(tapSound, soundOptions)
const generatedId = useId()
const input = useTemplateRef<HTMLInputElement>('input')
const { value, set: setValue } = useControlled(() => props.modelValue, props.defaultValue)
const { open: visible, setOpen: setVisible } = useOpenState(() => props.visible, props.defaultVisible, next => emit('update:visible', next), () => props.disabled)
const run = shallowRef<PasswordRun | null>(null)
let runId = 0
// The latest caret move, so the eye can glance at it. `tick` changes on every move, even to the same
// spot, so each one draws the eye again.
const caret = shallowRef<CaretMove | null>(null)

// An edit (or a parent changing the value) ends the run at once.
const active = computed(() => run.value !== null && run.value.text === value.value ? run.value : null)

function inputId() {
  return typeof attrs.id === 'string' && attrs.id ? attrs.id : generatedId
}
function wrapperAttrs() {
  return { class: attrs.class, style: attrs.style }
}
function inputAttrs() {
  const { class: _class, style: _style, id: _id, ...rest } = attrs
  return rest
}
function ariaLabel() {
  const own = attrs['aria-label']
  if (typeof own === 'string') return own
  return attrs['aria-labelledby'] ? undefined : t.value.password
}

/** How far along the text the caret sits, 0 at the start to 1 at the end. */
function caretRatio(element: HTMLInputElement) {
  const length = element.value.length
  return length ? (element.selectionEnd ?? length) / length : 0
}
function trackCaret(element: HTMLInputElement) {
  caret.value = { ratio: caretRatio(element), tick: (caret.value?.tick ?? 0) + 1 }
}

// Clicks and arrow keys move the caret without a select or input event; selectionchange catches
// every move while the field has focus.
function onSelectionChange() {
  const element = input.value
  if (element && document.activeElement === element) trackCaret(element)
}
onMounted(() => document.addEventListener('selectionchange', onSelectionChange))
onBeforeUnmount(() => document.removeEventListener('selectionchange', onSelectionChange))

// Start a run whenever `visible` flips, from a press or from a parent. After the DOM patch but
// before paint, so the input's text hides behind the layer without a flash.
watch(visible, (now) => {
  const element = input.value
  const chars = Array.from(value.value)
  // Only plain ASCII lines up glyph for glyph with the browser's mask, and a scrolled input would
  // put the layer out of step: those just swap.
  const fits = element !== null
    && element.scrollWidth <= element.clientWidth
    && chars.every(char => char >= ' ' && char <= '~')
  if (reduce.value || chars.length === 0 || !fits) {
    run.value = null
    return
  }
  runId += 1
  run.value = { id: runId, reveal: now, text: value.value }
}, { flush: 'post' })

function onInput(event: Event) {
  const element = event.target as HTMLInputElement
  trackCaret(element)
  setValue(element.value)
  emit('update:modelValue', element.value)
  // A parent that keeps its own text wins over what was just typed.
  void nextTick(() => {
    if (element.value !== value.value) element.value = value.value
  })
}
function onSelect(event: Event) {
  trackCaret(event.currentTarget as HTMLInputElement)
}
function endRun() {
  run.value = null
}
function toggle() {
  const next = !visible.value
  if (next) playShow()
  else playHide()
  setVisible(next)
}
</script>

<template>
  <div class="be-password" v-bind="wrapperAttrs()">
    <input
      ref="input"
      v-bind="inputAttrs()"
      :id="inputId()"
      class="be-password-input"
      :class="inputClass"
      :type="visible ? 'text' : 'password'"
      :value="value"
      :disabled="disabled"
      :autocomplete="autoComplete"
      :aria-label="ariaLabel()"
      :data-run="active ? '' : undefined"
      spellcheck="false"
      autocapitalize="off"
      autocorrect="off"
      @input="onInput"
      @select="onSelect"
    >
    <PasswordRevealRun v-if="active" :key="active.id" :run="active" @done="endRun" />
    <div class="be-password-toggle-slot">
      <Tooltip :content="visible ? t.hide : t.show">
        <motion.button
          type="button"
          class="be-password-toggle"
          :aria-label="t.show"
          :aria-pressed="visible"
          :aria-controls="inputId()"
          :disabled="disabled"
          :while-press="reduce ? undefined : { scale: 0.88 }"
          :transition="pressSpring"
          @click="toggle"
        >
          <PasswordRevealEye :visible="visible" :caret="caret" />
        </motion.button>
      </Tooltip>
    </div>
  </div>
</template>

<style scoped>
.be-password { position: relative; width: 100%; }
.be-password-input { box-sizing: border-box; width: 100%; height: 2.25rem; padding: 0 2.5rem 0 .875rem; border: 1px solid var(--beui-border); border-radius: 9999px; background: var(--beui-background); color: var(--beui-foreground); caret-color: var(--beui-foreground); font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: .875rem; line-height: 1.25rem; outline: none; }
.be-password-input::placeholder { color: var(--beui-muted-foreground); font-family: ui-sans-serif, system-ui, sans-serif; }
.be-password-input:focus-visible { box-shadow: 0 0 0 2px var(--beui-background), 0 0 0 4px color-mix(in oklab, var(--beui-ring) 50%, transparent); }
.be-password-input:disabled { cursor: not-allowed; opacity: .5; }
/* While the layer plays, it draws the text; the input keeps the caret and selection. */
.be-password-input[data-run] { color: transparent; }
.be-password-toggle-slot { position: absolute; top: 0; right: .25rem; bottom: 0; display: flex; align-items: center; }
.be-password-toggle { display: flex; width: 1.75rem; height: 1.75rem; align-items: center; justify-content: center; padding: 0; border: 0; border-radius: 9999px; background: transparent; color: var(--beui-muted-foreground); cursor: pointer; outline: none; transition: color .2s cubic-bezier(.4, 0, .2, 1), background-color .2s cubic-bezier(.4, 0, .2, 1); }
@media (hover: hover) { .be-password-toggle:hover { background: color-mix(in oklab, var(--beui-muted) 60%, transparent); color: var(--beui-foreground); } }
.be-password-toggle:focus-visible { box-shadow: 0 0 0 2px var(--beui-background), 0 0 0 4px color-mix(in oklab, var(--beui-ring) 50%, transparent); }
.be-password-toggle:disabled { pointer-events: none; opacity: .5; }
</style>
