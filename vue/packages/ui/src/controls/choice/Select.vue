<script lang="ts">
export { selectMessages, type SelectMessages } from './messages'
</script>

<script setup lang="ts">
import { animate, useMotionValue } from 'motion-v'
import { useReducedMotion } from '../../core/reduced-motion'
import { computed, nextTick, onBeforeUnmount, provide, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { useDismiss } from '../../core/dismiss'
import { easeOut } from '../../core/motion'
import { closeSound } from '../../sounds/close'
import { openSound } from '../../sounds/open'
import { selectSound } from '../../sounds/select'
import { useSound } from '../../sounds/use-sound'
import type { ChoiceOption } from '../types'
import { selectMessages, type SelectMessages } from './messages'
import { selectKey, type SelectContext } from './select-context'
import SelectContent from './SelectContent.vue'
import SelectItem from './SelectItem.vue'
import SelectTrigger from './SelectTrigger.vue'
import SelectValue from './SelectValue.vue'

// One progress value drives the surface, gap, corners and chevron. This short spring suits the full reveal
// distance; each reader clamps its small internal overshoot, so all visible endpoints settle together.
const UNFOLD_SPRING = { type: 'spring', visualDuration: 0.2, bounce: 0.12 } as const
// Exits are faster than entrances: the panel folds back on a short ease.
const UNFOLD_EXIT = { duration: 0.15, ease: easeOut } as const
// Opened or closed from the keyboard: no motion at all.
const INSTANT = { duration: 0 } as const

const props = withDefaults(defineProps<{
  /** Selected value (`v-model`). Leave unset for an uncontrolled select that starts at `defaultValue`. */
  modelValue?: string
  defaultValue?: string
  /**
   * Controlled open state of the panel (`v-model:open`). A layout that stacks selects can hold
   * this to keep exactly one panel open — the panel is absolutely positioned inside its field,
   * so two open at once paint over each other's options.
   */
  open?: boolean
  /** Uncontrolled initial open state. Default false. */
  defaultOpen?: boolean
  disabled?: boolean
  /** Shortcut for the common case: renders a trigger, a value and one item per option instead of the default slot. */
  options?: readonly ChoiceOption[]
  /** Placeholder shown by the shortcut's value while nothing is selected. */
  placeholder?: string
  /** Accessible name for the list. Falls back to the trigger. */
  label?: string
  /** Form field name; renders a hidden input carrying the selected value. */
  name?: string
  /** Override any built-in string. */
  labels?: Partial<SelectMessages>
  /** Play open, close and selection sounds. Default: false. */
  sound?: boolean
}>(), { open: undefined, defaultOpen: false, disabled: false })
const emit = defineEmits<{ 'update:modelValue': [value: string]; 'update:open': [open: boolean] }>()
defineSlots<{
  /** `SelectTrigger`, `SelectContent` and their children. */
  default?: () => unknown
  /** With `options`: replaces the trigger's value. */
  value?: (props: { option?: ChoiceOption }) => unknown
  /** With `options`: replaces an item's content. */
  option?: (props: { option: ChoiceOption; selected: boolean }) => unknown
}>()

const reduce = useReducedMotion()
const uid = useId()
const triggerId = `${uid}-trigger`
const listId = `${uid}-list`
const root = useTemplateRef<HTMLElement>('root')

const internalValue = shallowRef(props.defaultValue)
const current = computed(() => props.modelValue !== undefined ? props.modelValue : internalValue.value)
const internalOpen = shallowRef(props.defaultOpen)
const open = computed(() => props.open !== undefined ? props.open : internalOpen.value)
const progress = useMotionValue(open.value ? 1 : 0)
const placement = shallowRef<'bottom' | 'top'>('bottom')
const registry = shallowRef(new Map<string, { label: string; disabled: boolean }>())
// Whether the latest open or close skips its animation (the keyboard asked for it).
const instant = shallowRef(false)

const soundOptions = { enabled: () => props.sound === true }
const playOpen = useSound(openSound, soundOptions)
const playClose = useSound(closeSound, soundOptions)
const playSelect = useSound(selectSound, soundOptions)

function setOpen(next: boolean, now = false, quiet = false) {
  if ((next && props.disabled) || next === open.value) return
  instant.value = now
  if (!quiet) {
    if (next) playOpen()
    else playClose()
  }
  if (props.open === undefined) internalOpen.value = next
  emit('update:open', next)
}

// Keyboard closes restore focus synchronously so Tab continues from the trigger.
// Pointer picks wait for the pending hover and panel updates before restoring it.
function close(now = false, quiet = false, pointerPick = false) {
  const trigger = document.getElementById(triggerId)
  const restore = trigger && root.value?.contains(document.activeElement) && document.activeElement !== trigger
  if (restore && !pointerPick) trigger.focus()
  setOpen(false, now, quiet)
  if (restore && pointerPick) {
    nextTick(() => {
      const active = document.activeElement
      if (root.value?.contains(trigger) && (active === document.body || root.value.contains(active))) {
        trigger.focus({ preventScroll: true })
      }
    })
  }
}
function select(next: string, fromKeyboard = false) {
  if (props.disabled || !open.value || registry.value.get(next)?.disabled) return
  playSelect()
  if (props.modelValue === undefined) internalValue.value = next
  emit('update:modelValue', next)
  close(fromKeyboard, true, !fromKeyboard)
}

function register(value: string, label: string, disabled: boolean) {
  const entry = registry.value.get(value)
  if (entry?.label === label && entry.disabled === disabled) return
  registry.value = new Map(registry.value).set(value, { label, disabled })
}
function unregister(value: string) {
  if (!registry.value.has(value)) return
  const next = new Map(registry.value)
  next.delete(value)
  registry.value = next
}
const rows = computed(() => Array.from(registry.value, ([id, entry]) => ({ id, label: entry.label, disabled: entry.disabled })))

// Reduced motion has no travel, so the progress only carries a short fade. A keyboard open or close jumps.
// `instant` is read, not watched: it is set together with the open state, and a controlled `open` arrives later.
let animation: ReturnType<typeof animate> | undefined
watch([open, reduce], ([isOpen, reduced]) => {
  animation?.stop()
  animation = animate(progress, isOpen ? 1 : 0, instant.value ? INSTANT : reduced ? { duration: 0.12 } : isOpen ? UNFOLD_SPRING : UNFOLD_EXIT)
}, { flush: 'sync' })
onBeforeUnmount(() => animation?.stop())

// Escape hands focus back to the trigger and closes at once; an outside press
// leaves focus where the press put it and folds the panel away.
useDismiss(open, reason => (reason === 'escape' ? close(true) : setOpen(false)), root)

const selectedOption = computed(() => props.options?.find(option => option.value === current.value))

const context: SelectContext = {
  value: current,
  open,
  setOpen,
  select,
  register,
  unregister,
  labelFor: value => value === undefined ? undefined : registry.value.get(value)?.label,
  rows,
  close,
  instant,
  reduce,
  progress,
  triggerId,
  listId,
  disabled: computed(() => props.disabled),
  placement,
  strings: computed(() => ({ ...selectMessages, ...props.labels })),
  label: computed(() => props.label),
}
provide(selectKey, context)
</script>

<template>
  <div ref="root" class="be-select">
    <input v-if="name && current !== undefined" type="hidden" :name="name" :value="current" :disabled="disabled">
    <slot>
      <template v-if="options">
        <SelectTrigger>
          <span v-if="$slots.value" class="be-select-value" :data-placeholder="selectedOption ? undefined : ''">
            <slot name="value" :option="selectedOption" />
          </span>
          <SelectValue v-else :placeholder="placeholder" />
        </SelectTrigger>
        <SelectContent>
          <template v-for="(option, index) in options" :key="option.value">
            <div v-if="option.group && option.group !== options[index - 1]?.group" class="be-select-group" aria-hidden="true">{{ option.group }}</div>
            <SelectItem :value="option.value" :disabled="option.disabled" :label="option.label">
              <slot name="option" :option="option" :selected="option.value === current">
                <span v-if="option.color" class="be-select-option"><span class="be-select-dot" :style="{ background: option.color }" />{{ option.label }}</span>
                <template v-else>{{ option.label }}</template>
              </slot>
            </SelectItem>
          </template>
        </SelectContent>
      </template>
    </slot>
  </div>
</template>

<style scoped>
.be-select { position: relative; box-sizing: border-box; }
.be-select-value { min-width: 0; flex: 1 1 0%; overflow: hidden; color: var(--beui-foreground); text-align: left; }
.be-select-value[data-placeholder] { color: var(--beui-muted-foreground); }
.be-select-option { display: inline-flex; align-items: center; gap: .5rem; }
.be-select-dot { width: .65rem; height: .65rem; border-radius: 50%; }
.be-select-group { padding: .375rem .75rem .125rem; color: var(--beui-muted-foreground); font-size: .75rem; }
</style>
