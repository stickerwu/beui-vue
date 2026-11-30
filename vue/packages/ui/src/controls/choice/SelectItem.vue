<script setup lang="ts">
import { motion } from 'motion-v'
import { computed, inject, onBeforeUnmount, onMounted, onUpdated, useSlots } from 'vue'
import { easeOut } from '../../core/motion'
import MenuItemHighlight, { MENU_ITEM_CLASS } from '../menu/MenuItemHighlight.vue'
import { plainText, selectActiveKey, useSelectContext } from './select-context'

defineOptions({ inheritAttrs: false })

const INSTANT = { duration: 0 } as const
// A shared short reveal keeps late rows in long, scrolled lists ready with the surface. Per-index staggering can
// delay visible rows by over a second. `custom` is the instant flag: rows of a list opened from the keyboard are
// simply there, like the panel around them.
const ITEM_VARIANTS = {
  hidden: (instant = false) => ({ opacity: 0, y: -4, transition: instant ? INSTANT : { duration: 0.08, ease: easeOut } }),
  show: (instant = false) => ({ opacity: 1, y: 0, transition: instant ? INSTANT : { duration: 0.12, ease: easeOut } }),
}

const props = withDefaults(defineProps<{
  value: string
  disabled?: boolean
  /** Text shown in `SelectValue` and used for typeahead. Defaults to the children's text, or `value` when they are not plain text. */
  label?: string
}>(), { disabled: false })
defineSlots<{ default?: () => unknown }>()

const ctx = useSelectContext('SelectItem')
const activeOption = inject(selectActiveKey, null)
const slots = useSlots()
const selected = computed(() => ctx.value.value === props.value)
const active = computed(() => activeOption?.activeId.value === props.value)

// The label is read where the slot renders, so it stays reactive to the children; registration follows each
// render, once the row is in the document.
let registered: { value: string; label: string; disabled: boolean } | undefined
let latest = { value: props.value, label: props.value, disabled: props.disabled }
function track() {
  latest = { value: props.value, label: props.label ?? plainText(slots.default?.()) ?? props.value, disabled: props.disabled }
  return true
}
function sync() {
  if (registered && registered.value !== latest.value) ctx.unregister(registered.value)
  ctx.register(latest.value, latest.label, latest.disabled)
  registered = latest
}
onMounted(sync)
onUpdated(sync)
onBeforeUnmount(() => { if (registered) ctx.unregister(registered.value) })

// A resting pointer makes this the active option, so the highlight follows the mouse the same way it follows
// the arrow keys.
function onPointerMove(event: PointerEvent) {
  if (event.pointerType !== 'touch' && !props.disabled && !active.value) activeOption?.setActive(props.value)
}
// Enter or Space on the option (`detail` 0) closes without folding.
function onClick(event: MouseEvent) {
  ctx.select(props.value, event.detail === 0)
}
</script>

<template>
  <motion.div v-if="track()" :custom="ctx.instant.value" :variants="ITEM_VARIANTS">
    <button
      v-bind="$attrs" type="button" role="option" :class="[MENU_ITEM_CLASS, 'be-select-item']" :aria-selected="selected" :disabled="disabled"
      :data-selected="selected || undefined" :tabindex="active ? 0 : -1" :data-listbox-id="value" @pointermove="onPointerMove" @click="onClick"
    >
      <!-- One highlight for the whole list: it glides after the pointer and jumps after a key. The selected
           option is marked by its check. -->
      <MenuItemHighlight v-if="active && !disabled" :layout-id="`${ctx.listId}-highlight`" :reduce="ctx.reduce.value" :instant="!activeOption?.glide.value" />
      <span class="be-select-item-body"><slot /></span>
      <svg v-if="selected" class="be-select-check" aria-hidden="true" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
    </button>
  </motion.div>
</template>

<style scoped>
.be-select-item { justify-content: space-between; gap: .5rem; color: var(--beui-foreground); cursor: pointer; }
.be-select-item:disabled { pointer-events: none; opacity: .5; cursor: default; }
.be-select-item-body { display: flex; min-width: 0; flex: 1 1 0%; align-items: center; gap: .5rem; }
.be-select-check { flex: none; }
</style>
