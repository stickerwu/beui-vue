<script lang="ts">
/** English defaults for `PromptInput`. Override per instance with `labels`. */
export const promptInputMessages = {
  placeholder: 'Ask the agent to do something…',
  label: 'Prompt',
  addToPrompt: 'Add to prompt',
  chooseModel: 'Choose model',
  send: 'Send prompt',
  stop: 'Stop generating',
  commands: 'Commands',
}
export type PromptInputMessages = typeof promptInputMessages

/** A model offered in the model menu. `icon` is a lucide name from `AgentIcon` or an image URL. */
export interface PromptModel {
  /** Unique key, passed to `@model-change` and `@submit`. */
  value: string
  /** Name shown in the model menu and on its trigger when selected. */
  label: string
  /** Icon before the label in the menu and on the trigger: an `AgentIcon` name or an image URL. */
  icon?: string
  /** Stops the model from being picked. */
  disabled?: boolean
}
/** An item in the add menu. `icon` is a lucide name from `AgentIcon` or an image URL. */
export interface PromptAction {
  /** Unique key, passed to `@action` when the item is chosen. */
  value: string
  /** Item text in the add menu. */
  label: string
  /** Muted line under the label. */
  description?: string
  /** Icon before the label: an `AgentIcon` name or an image URL. */
  icon?: string
  /** Stops the item from being chosen. */
  disabled?: boolean
}
/** A slash command. `icon` is a lucide name from `AgentIcon` or an image URL. */
export interface PromptCommand {
  /** What follows the slash: typing `/value` finds it, and picking it writes `/value ` into the prompt. */
  value: string
  /** Name shown in the command list. Also matched while typing. */
  label: string
  /** Muted line beside the label. */
  description?: string
  /** Icon before the label: an `AgentIcon` name or an image URL. */
  icon?: string
}
</script>

<script setup lang="ts">
import { AnimatePresence, motion } from 'motion-v'
import { useReducedMotion } from '../core/reduced-motion'
import { computed, nextTick, onBeforeUnmount, onMounted, shallowRef, useId, watch } from 'vue'
import ButtonBase from '../ButtonBase.vue'
import DropdownMenu from '../controls/menu/DropdownMenu.vue'
import DropdownMenuContent from '../controls/menu/DropdownMenuContent.vue'
import DropdownMenuItem from '../controls/menu/DropdownMenuItem.vue'
import DropdownMenuRadioGroup from '../controls/menu/DropdownMenuRadioGroup.vue'
import DropdownMenuRadioItem from '../controls/menu/DropdownMenuRadioItem.vue'
import DropdownMenuTrigger from '../controls/menu/DropdownMenuTrigger.vue'
import MenuItemHighlight, { MENU_ITEM_CLASS } from '../controls/menu/MenuItemHighlight.vue'
import Tooltip from '../controls/tooltip/Tooltip.vue'
import { easeOut, layoutSpring, swapSpring } from '../core/motion'
import AgentIcon from './AgentIcon.vue'
import ClipResizeFrame from './ClipResizeFrame.vue'
import { agentIcons, type AgentIconName } from './icons'
import { useHasListener, useValue, type Labels } from './shared'
import { useRowCursor } from './use-row-cursor'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
  /** The prompt text, for controlled use. */
  modelValue?: string
  /** The prompt text, for controlled use. */
  value?: string
  /** The initial prompt text when uncontrolled. Default: "" */
  defaultValue?: string
  /** Models listed in the model menu. Hidden when empty. */
  models?: PromptModel[]
  /** The selected model's value, for controlled use. */
  model?: string
  /** The initial model when uncontrolled. Default: the first model */
  defaultModel?: string
  /** Items in the add menu next to the input. Hidden when empty. */
  actions?: PromptAction[]
  /** Slash commands. Typing `/` at the start of a word lists them above the input. Hidden when empty. */
  commands?: PromptCommand[]
  /** Swaps send for a stop button and blocks new prompts. Default: false */
  loading?: boolean
  /** Disables the input and every control. Default: false */
  disabled?: boolean
  /** Height of the empty input, in text rows. Default: 2 */
  minRows?: number
  /** Rows the input grows to before it scrolls. Default: 8 */
  maxRows?: number
  /** Override any built-in string. */
  labels?: Labels
  /** Placeholder of the input. Default: "Ask the agent to do something…" */
  placeholder?: string
  /** Accessible name of the input. Default: "Prompt" */
  ariaLabel?: string
}>(), { defaultValue: '', models: () => [], actions: () => [], commands: () => [], minRows: 2, maxRows: 8 })
const emit = defineEmits<{
  'update:modelValue': [value: string]
  /** Called with the new text on every edit. */
  valueChange: [value: string]
  'update:model': [value: string]
  /** Called with the model's value when a model is picked. */
  modelChange: [value: string]
  /** Called with the trimmed prompt and selected model on Enter or the send button. */
  submit: [value: string, model?: string]
  /** Called when the stop button is pressed while loading. */
  stop: []
  /** Called with the action's value when an add menu item is chosen. */
  action: [value: string]
  /** Called with the command's value when a slash command is picked. */
  command: [value: string]
  keydown: [event: KeyboardEvent]
}>()
defineSlots<{
  /** Extra controls placed between the add menu and the model menu. */
  'leading-action'?(): unknown
  /** Replaces the icon of a model row and of the trigger. */
  'model-icon'?(props: { model: PromptModel }): unknown
  /** Replaces the icon of an action row. */
  'action-icon'?(props: { action: PromptAction }): unknown
  /** Replaces the icon of a slash command row. */
  'command-icon'?(props: { command: PromptCommand }): unknown
}>()

// The slash list rises in and drops away faster; rows fade in and out as the filter changes, and the
// rest slide into place.
const LIST_IN = { duration: 0.18, ease: easeOut } as const
const LIST_OUT = { duration: 0.12, ease: easeOut } as const
const ROW_OUT = { duration: 0.1, ease: easeOut } as const
const ROW_MOVE = { layout: layoutSpring, opacity: { duration: 0.16, ease: easeOut } } as const

const reduce = useReducedMotion()
const t = computed(() => ({ ...promptInputMessages, ...props.labels }))
const { value, set } = useValue(() => props.modelValue ?? props.value, props.defaultValue, next => { emit('update:modelValue', next); emit('valueChange', next) })
const selected = useValue(() => props.model, props.defaultModel ?? props.models[0]?.value, next => { emit('update:model', next); emit('modelChange', next) })
const currentModelValue = selected.value
const currentModel = computed(() => props.models.find(option => option.value === currentModelValue.value))
const hasStop = useHasListener('stop')

const textarea = shallowRef<HTMLTextAreaElement | null>(null)
const mirror = shallowRef<HTMLElement | null>(null)
const actionsOpen = shallowRef(false)
const modelOpen = shallowRef(false)
const canSend = computed(() => Boolean(value.value.trim()) && !props.disabled && !props.loading)

// Slash commands: the word before the caret, when it starts with `/`.
const caret = shallowRef(value.value.length)
// Escape closes the list for the slash it was opened by, until another one.
const dismissedAt = shallowRef(-1)
const baseId = useId()
const slash = computed(() => props.commands.length ? /(?:^|\s)\/([\w-]*)$/.exec(value.value.slice(0, caret.value)) : null)
const query = computed(() => slash.value ? slash.value[1]!.toLowerCase() : '')
const slashAt = computed(() => slash.value ? caret.value - slash.value[1]!.length - 1 : -1)
const matches = computed(() => slash.value
  ? props.commands.filter(command => command.value.toLowerCase().includes(query.value) || command.label.toLowerCase().includes(query.value))
  : [])
const slashOpen = computed(() => matches.value.length > 0 && slashAt.value !== dismissedAt.value && !props.disabled)
const { activeIndex, moveTo, moveActive } = useRowCursor(() => matches.value.map(command => ({ id: command.value })), () => query.value)
const activeCommand = computed(() => slashOpen.value ? matches.value[activeIndex.value] : undefined)
const listId = `${baseId}-commands`
const optionId = (command: string) => `${baseId}-command-${command}`
// Pointer moves glide the highlight; arrow keys jump it, a spring would only trail behind fast arrowing.
const glide = shallowRef(false)

let observer: ResizeObserver | undefined

function size() {
  const field = textarea.value
  const measure = mirror.value
  if (!field || !measure || field.value !== value.value) return
  const next = Math.min(Math.max(measure.scrollHeight, props.minRows * 24), props.maxRows * 24)
  const height = `${next}px`
  if (field.style.height !== height) field.style.height = height
}

function syncCaret() {
  const field = textarea.value
  if (field && field.selectionStart !== caret.value) caret.value = field.selectionStart
}

function onInput(event: Event) {
  const field = event.target as HTMLTextAreaElement
  set(field.value)
  caret.value = field.selectionStart
}

function pickCommand(command: PromptCommand) {
  const inserted = `/${command.value} `
  const next = value.value.slice(0, slashAt.value) + inserted + value.value.slice(caret.value)
  const nextCaret = slashAt.value + inserted.length
  set(next)
  caret.value = nextCaret
  emit('command', command.value)
  nextTick(() => {
    textarea.value?.focus({ preventScroll: true })
    textarea.value?.setSelectionRange(nextCaret, nextCaret)
  })
}

function hoverCommand(command: PromptCommand, active: boolean) {
  if (active) return
  glide.value = true
  moveTo(command.value)
}

function send() {
  const prompt = value.value.trim()
  if (!prompt || props.disabled || props.loading) return
  emit('submit', prompt, currentModelValue.value)
  if (props.modelValue === undefined && props.value === undefined) set('')
  textarea.value?.focus({ preventScroll: true })
}

function keydown(event: KeyboardEvent) {
  emit('keydown', event)
  const composing = event.isComposing || event.keyCode === 229
  if (slashOpen.value && !event.defaultPrevented && !composing) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      glide.value = false
      moveActive(event.key === 'ArrowDown' ? 1 : -1)
      return
    }
    if ((event.key === 'Enter' && !event.shiftKey) || event.key === 'Tab') {
      event.preventDefault()
      if (activeCommand.value) pickCommand(activeCommand.value)
      return
    }
    if (event.key === 'Escape') {
      // Claimed here, so a dialog or sheet around the input stays open.
      event.preventDefault()
      dismissedAt.value = slashAt.value
      return
    }
  }
  if (event.defaultPrevented || event.key !== 'Enter' || event.shiftKey || composing) return
  event.preventDefault()
  send()
}

function chooseModel(next: string) {
  selected.set(next)
}

function onStop() {
  if (props.loading) emit('stop')
}

watch([value, () => props.minRows, () => props.maxRows], size, { flush: 'post' })
// A generation that starts closes any open menu: their triggers turn disabled.
watch(() => props.loading, loading => { if (loading) { actionsOpen.value = false; modelOpen.value = false } })
// A value replaced from outside moves the caret to its end, as the browser does.
watch(value, next => { if (textarea.value && document.activeElement !== textarea.value) caret.value = next.length }, { flush: 'post' })
onMounted(() => {
  observer = new ResizeObserver(size)
  if (textarea.value) observer.observe(textarea.value)
  nextTick(size)
})
onBeforeUnmount(() => observer?.disconnect())

const isIconName = (icon?: string): icon is AgentIconName => Boolean(icon && icon in agentIcons)
</script>

<template>
  <form class="be-pi" :class="[$attrs.class, { 'be-pi-disabled': disabled }]" :style="($attrs.style as any)" @submit.prevent="send">
    <div ref="mirror" class="be-pi-measure" aria-hidden="true">{{ value }}&#8203;</div>

    <!-- The list rises a few px out of the input as it fades in, and drops back faster. Focus stays in
         the input, which drives it with the arrow keys. As you filter, its top edge glides (the list is
         anchored at its bottom, above the input), leaving rows fade and the rest slide into place. -->
    <AnimatePresence>
      <motion.div
        v-if="slashOpen"
        key="commands"
        class="be-pi-commands"
        :initial="reduce ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.98 }"
        :animate="{ opacity: 1, y: 0, scale: 1 }"
        :exit="reduce ? { opacity: 0, pointerEvents: 'none', transition: LIST_OUT } : { opacity: 0, y: 4, pointerEvents: 'none', transition: LIST_OUT }"
        :transition="LIST_IN"
        :style="{ transformOrigin: 'bottom left' }"
      >
        <ClipResizeFrame edge="top" content-class="be-pi-commands-content">
          <div :id="listId" role="listbox" :aria-label="t.commands" class="be-pi-listbox">
            <AnimatePresence :initial="false" mode="popLayout">
              <motion.button
                v-for="(command, index) in matches"
                :id="optionId(command.value)"
                :key="command.value"
                :layout="reduce ? false : 'position'"
                :initial="{ opacity: 0 }"
                :animate="{ opacity: 1 }"
                :exit="{ opacity: 0, transition: ROW_OUT }"
                :transition="ROW_MOVE"
                type="button"
                role="option"
                :aria-selected="index === activeIndex"
                tabindex="-1"
                :class="[MENU_ITEM_CLASS, 'be-pi-command']"
                @pointermove="hoverCommand(command, index === activeIndex)"
                @pointerdown.prevent
                @click="pickCommand(command)"
              >
                <MenuItemHighlight v-if="index === activeIndex" :layout-id="`${baseId}-command-highlight`" :reduce="Boolean(reduce)" :instant="!glide" />
                <span v-if="command.icon || $slots['command-icon']" aria-hidden="true" class="be-pi-command-icon">
                  <slot name="command-icon" :command="command"><AgentIcon v-if="isIconName(command.icon)" :name="command.icon" :size="16" /><img v-else :src="command.icon" alt="" width="16" height="16"></slot>
                </span>
                <span class="be-pi-command-label">{{ command.label }}</span>
                <span v-if="command.description" class="be-pi-command-description">{{ command.description }}</span>
                <span class="be-pi-command-value">/{{ command.value }}</span>
              </motion.button>
            </AnimatePresence>
          </div>
        </ClipResizeFrame>
      </motion.div>
    </AnimatePresence>

    <textarea
      ref="textarea"
      v-bind="{ ...$attrs, class: undefined, style: undefined }"
      class="be-pi-field"
      :aria-label="ariaLabel ?? t.label"
      :placeholder="placeholder ?? t.placeholder"
      :value="value"
      :disabled="disabled"
      :rows="minRows"
      :aria-autocomplete="commands.length ? 'list' : undefined"
      :aria-controls="slashOpen ? listId : undefined"
      :aria-activedescendant="activeCommand ? optionId(activeCommand.value) : undefined"
      @input="onInput"
      @select="syncCaret"
      @keyup="syncCaret"
      @click="syncCaret"
      @focus="syncCaret"
      @keydown="keydown"
    />

    <div class="be-pi-bar">
      <!-- The library menu: arrow keys and typeahead, a highlight that glides between rows, and no
           animation when the keyboard opens it. The plus turns into a cross while it is open. -->
      <DropdownMenu v-if="actions.length" v-model:open="actionsOpen">
        <Tooltip :content="t.addToPrompt" side="top">
          <DropdownMenuTrigger :disabled="disabled || loading">
            <ButtonBase variant="ghost" size="icon" class="be-pi-round be-pi-add" :disabled="disabled || loading" :aria-label="t.addToPrompt">
              <motion.span aria-hidden="true" class="be-pi-icon" :animate="{ rotate: actionsOpen ? 45 : 0 }" :transition="reduce ? { duration: 0 } : swapSpring">
                <AgentIcon name="Plus" :size="16" />
              </motion.span>
            </ButtonBase>
          </DropdownMenuTrigger>
        </Tooltip>
        <DropdownMenuContent side="top" align="start" :side-offset="8" class="be-pi-menu be-pi-actions">
          <DropdownMenuItem v-for="action in actions" :key="action.value" :disabled="action.disabled" :text-value="action.label" class="be-pi-action" @select="emit('action', action.value)">
            <span v-if="action.icon || $slots['action-icon']" aria-hidden="true" class="be-pi-action-icon">
              <slot name="action-icon" :action="action"><AgentIcon v-if="isIconName(action.icon)" :name="action.icon" :size="16" /><img v-else :src="action.icon" alt="" width="16" height="16"></slot>
            </span>
            <!-- One line each: a menu row is read at a glance. -->
            <span class="be-pi-action-text">
              <span class="be-pi-action-label">{{ action.label }}</span>
              <span v-if="action.description" class="be-pi-action-description">{{ action.description }}</span>
            </span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <slot name="leading-action" />

      <!-- The same menu as the plus: a model is a pick from a short list, with the check at the end of the chosen row. -->
      <DropdownMenu v-if="models.length" v-model:open="modelOpen">
        <DropdownMenuTrigger :disabled="disabled || loading">
          <button type="button" class="be-pi-model" :disabled="disabled || loading">
            <span v-if="currentModel && (currentModel.icon || $slots['model-icon'])" aria-hidden="true" class="be-pi-model-icon">
              <slot name="model-icon" :model="currentModel"><AgentIcon v-if="isIconName(currentModel.icon)" :name="currentModel.icon" :size="14" /><img v-else :src="currentModel.icon" alt="" width="16" height="16" referrerpolicy="no-referrer"></slot>
            </span>
            <span class="be-pi-model-label">{{ currentModel?.label ?? t.chooseModel }}</span>
            <motion.span aria-hidden="true" class="be-pi-chevron" :animate="{ rotate: modelOpen ? 180 : 0 }" :transition="reduce ? { duration: 0 } : swapSpring">
              <AgentIcon name="ChevronDown" :size="14" />
            </motion.span>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="start" :side-offset="8" class="be-pi-menu be-pi-models">
          <DropdownMenuRadioGroup :value="currentModelValue ?? ''" @update:value="chooseModel">
            <DropdownMenuRadioItem v-for="option in models" :key="option.value" :value="option.value" :disabled="option.disabled" close-on-select :text-value="option.label">
              <span v-if="option.icon || $slots['model-icon']" aria-hidden="true" class="be-pi-option-icon">
                <slot name="model-icon" :model="option"><AgentIcon v-if="isIconName(option.icon)" :name="option.icon" :size="16" /><img v-else :src="option.icon" alt="" width="16" height="16" referrerpolicy="no-referrer"></slot>
              </span>
              <span class="be-pi-option-label">{{ option.label }}</span>
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <span class="be-pi-send-wrap">
        <Tooltip :content="loading ? t.stop : t.send" side="top">
          <ButtonBase
            :type="loading ? 'button' : 'submit'"
            size="icon"
            class="be-pi-round be-pi-send"
            :data-empty="!loading && !canSend ? '' : undefined"
            :disabled="loading ? !hasStop() : !canSend"
            :aria-label="loading ? t.stop : t.send"
            @click="onStop"
          >
            <AnimatePresence :initial="false" mode="popLayout">
              <!-- A little blur melts the arrow into the square, so the swap reads as one icon changing rather than two crossing. -->
              <motion.span
                :key="loading ? 'stop' : 'send'"
                class="be-pi-icon"
                :initial="reduce ? { opacity: 1 } : { opacity: 0, y: 3, scale: .8, filter: 'blur(2px)' }"
                :animate="{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }"
                :exit="reduce ? { opacity: 0 } : { opacity: 0, y: -3, scale: .8, filter: 'blur(2px)' }"
                :transition="reduce ? { duration: 0 } : swapSpring"
              >
                <svg v-if="loading" width="12" height="12" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2" /></svg>
                <AgentIcon v-else name="ArrowUp" :size="16" />
              </motion.span>
            </AnimatePresence>
          </ButtonBase>
        </Tooltip>
        <!-- While the agent works, a thin arc circles the stop button. -->
        <AnimatePresence>
          <motion.svg
            v-if="loading"
            key="working"
            aria-hidden="true"
            viewBox="0 0 40 40"
            class="be-pi-working"
            :initial="{ opacity: 0, scale: reduce ? 1 : 0.9 }"
            :animate="{ opacity: 1, scale: 1, rotate: reduce ? 0 : 360 }"
            :exit="{ opacity: 0, transition: { duration: 0.15, ease: easeOut } }"
            :transition="{ opacity: { duration: 0.2, ease: easeOut }, scale: { duration: 0.2, ease: easeOut }, rotate: { duration: 1, ease: 'linear', repeat: Infinity } }"
          >
            <circle cx="20" cy="20" r="19" fill="none" stroke="currentColor" stroke-opacity="0.15" stroke-width="1.5" />
            <circle cx="20" cy="20" r="19" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="30 90" />
          </motion.svg>
        </AnimatePresence>
      </span>
    </div>
  </form>
</template>

<style>
.be-pi {
  position: relative; box-sizing: border-box; width: 100%; padding: .5rem;
  border: 1px solid color-mix(in srgb, var(--beui-border) 80%, transparent); border-radius: 1.5rem;
  background: var(--beui-background); color: var(--beui-foreground);
  font-size: .875rem; line-height: 1.5rem; transition: border-color .15s;
}
.be-pi:focus-within { border-color: color-mix(in srgb, var(--beui-foreground) 25%, transparent); }
.be-pi-disabled { opacity: .6; }
.be-pi-measure, .be-pi-field {
  box-sizing: border-box; font: inherit; font-size: .875rem; line-height: 1.5rem; overflow-wrap: break-word;
}
.be-pi-measure {
  position: absolute; inset-inline: .5rem; top: 0; padding-inline: .5rem;
  visibility: hidden; pointer-events: none; white-space: pre-wrap;
}
.be-pi-field {
  display: block; width: 100%; resize: none; overflow-y: auto; margin: 0; border: 0; outline: none;
  padding: .375rem .5rem 0; background: transparent; color: var(--beui-foreground);
  scrollbar-width: none; -ms-overflow-style: none;
}
.be-pi-field::-webkit-scrollbar { display: none; }
.be-pi .be-pi-field:focus, .be-pi .be-pi-field:focus-visible { outline: none; box-shadow: none; }
.be-pi-field::placeholder { color: color-mix(in srgb, var(--beui-muted-foreground) 55%, transparent); }
.be-pi-bar { display: flex; align-items: center; gap: .25rem; min-height: 2rem; margin-top: .25rem; }
.be-pi-round.be-button[data-size=icon] { width: 2rem; height: 2rem; border-radius: 999px; }
.be-pi .be-pi-add.be-button[data-state=open][data-variant] { background: color-mix(in srgb, var(--beui-foreground) 6%, transparent); color: var(--beui-foreground); }
.be-pi-icon { display: grid; place-items: center; }

/* Send and stop. Nothing to send: a quiet gray chip, not a dimmed primary. It lights up the moment there is a prompt. */
.be-pi-send-wrap { position: relative; display: flex; margin-inline-start: auto; }
.be-pi .be-pi-send.be-button[data-empty] { background: color-mix(in srgb, var(--beui-foreground) 6%, transparent); color: var(--beui-muted-foreground); }
.be-pi .be-pi-send.be-button[data-empty]:disabled { opacity: 1; }
.be-pi-working { position: absolute; inset: -.25rem; width: 2.5rem; height: 2.5rem; color: var(--beui-primary); pointer-events: none; }

/* Model trigger: a pill that tints on hover and while its menu is open. */
.be-pi-model {
  display: inline-flex; box-sizing: border-box; height: 2rem; min-width: 0; max-width: 13rem; align-items: center; gap: .375rem;
  margin: 0; padding: 0 .75rem; border: 0; border-radius: 9999px; background: transparent;
  color: var(--beui-muted-foreground); font: inherit; font-size: .75rem; line-height: 1rem; cursor: pointer; outline: none;
  transition: color .15s cubic-bezier(.4, 0, .2, 1), background-color .15s cubic-bezier(.4, 0, .2, 1);
}
.be-pi-model:is(:hover, [data-state=open]) { background: color-mix(in srgb, var(--beui-foreground) 6%, transparent); color: var(--beui-foreground); }
.be-pi-model:focus-visible { box-shadow: 0 0 0 2px var(--beui-ring); }
.be-pi-model:disabled { pointer-events: none; }
.be-pi-model-icon { display: flex; flex: none; align-items: center; justify-content: center; width: 1rem; height: 1rem; }
.be-pi-model-icon svg { width: .875rem; height: .875rem; }
.be-pi-model-icon img { width: 1rem; height: 1rem; border-radius: .125rem; object-fit: contain; }
.be-pi-model-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.be-pi-chevron { display: flex; flex: none; }

/* The add and model menus (teleported to the body, so these stay unscoped). */
.be-menu-panel.be-pi-actions { width: 18rem; }
.be-menu-panel.be-pi-models { width: 14rem; }
.be-pi-menu img { width: 1rem; height: 1rem; border-radius: .125rem; object-fit: contain; }
.be-menu-item.be-pi-action { align-items: flex-start; }
.be-pi-action-icon { display: flex; flex: none; margin-top: .125rem; }
.be-pi-action-text { flex: 1; min-width: 0; }
.be-pi-action-label { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.be-pi-action-description { display: block; overflow: hidden; color: var(--beui-muted-foreground); font-size: .75rem; line-height: 1rem; text-overflow: ellipsis; white-space: nowrap; }
.be-pi-option-icon { display: flex; flex: none; }
.be-pi-option-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

/* Slash commands, anchored above the input. */
.be-pi-commands { position: absolute; inset-inline: 0; bottom: 100%; z-index: 20; margin-bottom: .5rem; }
.be-pi-commands-content { padding: .5rem; }
.be-pi-listbox { position: relative; max-height: 15rem; overflow-y: auto; overscroll-behavior: contain; }
.be-menu-row.be-pi-command { gap: .625rem; color: var(--beui-foreground); cursor: default; }
.be-pi-command-icon { display: flex; flex: none; color: var(--beui-muted-foreground); }
.be-pi-command-icon :is(svg, img) { width: 1rem; height: 1rem; }
.be-pi-command-label { flex: none; }
.be-pi-command-description { min-width: 0; overflow: hidden; color: var(--beui-muted-foreground); font-size: .75rem; line-height: 1rem; text-overflow: ellipsis; white-space: nowrap; }
.be-pi-command-value { flex: none; margin-left: auto; color: color-mix(in srgb, var(--beui-muted-foreground) 70%, transparent); font-family: var(--font-mono, ui-monospace, monospace); font-size: .75rem; line-height: 1rem; }
</style>
