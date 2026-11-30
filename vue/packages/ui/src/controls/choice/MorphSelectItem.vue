<script setup lang="ts">
import { motion } from 'motion-v'
import { computed, inject, onBeforeUnmount, onMounted, onUpdated, useSlots } from 'vue'
import MenuItemHighlight, { MENU_ITEM_CLASS } from '../menu/MenuItemHighlight.vue'
import { morphActiveKey, morphRegistrarKey, plainText, useMorphSelectContext } from './select-context'

defineOptions({ inheritAttrs: false })

const ITEM = { hidden: { opacity: 0, y: -6, filter: 'blur(3px)' }, show: { opacity: 1, y: 0, filter: 'blur(0px)' } }

const props = withDefaults(defineProps<{
  value: string
  disabled?: boolean
  /** Text shown in `MorphSelectValue` and used for typeahead. Defaults to the children's text, or `value` when they are not plain text. */
  label?: string
}>(), { disabled: false })
defineSlots<{ default?: () => unknown }>()

const ctx = useMorphSelectContext('MorphSelectItem')
const activeOption = inject(morphActiveKey, null)
// The hidden copy only registers; no stray options outside the listbox.
const registrarOnly = inject(morphRegistrarKey, false)
const slots = useSlots()
const selected = computed(() => ctx.value.value === props.value)
const active = computed(() => activeOption?.activeId.value === props.value)

// The label is read where the slot renders, so it stays reactive to the children; registration follows each
// render, once the row is in the document.
let registered: { value: string; label: string; disabled: boolean } | undefined
let latest = { value: props.value, label: props.value, disabled: props.disabled }
function track() {
  latest = { value: props.value, label: props.label ?? plainText(slots.default?.()) ?? props.value, disabled: props.disabled }
  return !registrarOnly
}
function sync() {
  if (registered) {
    if (registered.value === latest.value && registered.label === latest.label && registered.disabled === latest.disabled) return
    ctx.unregister(registered.value)
  }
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
// Enter or Space on the option (`detail` 0) closes without the morph.
function onClick(event: MouseEvent) {
  ctx.select(props.value, event.detail === 0)
}
</script>

<template>
  <motion.li v-if="track()" role="none" :variants="ctx.reduce.value || ctx.instant.value ? undefined : ITEM">
    <button
      v-bind="$attrs" type="button" role="option" :class="[MENU_ITEM_CLASS, 'be-smorph-item']" :aria-selected="selected" :disabled="disabled"
      :data-selected="selected || undefined" :tabindex="active ? 0 : -1" :data-listbox-id="value" @pointermove="onPointerMove" @click="onClick"
    >
      <!-- One highlight for the whole list: it glides after the pointer and jumps after a key. The selected
           option is marked by its check. -->
      <MenuItemHighlight v-if="active && !disabled" :layout-id="`${ctx.listId}-highlight`" :reduce="ctx.reduce.value" :instant="!activeOption?.glide.value" />
      <span class="be-smorph-item-body"><slot /></span>
      <svg v-if="selected" class="be-smorph-check" aria-hidden="true" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
    </button>
  </motion.li>
</template>

<style scoped>
.be-smorph-item { justify-content: space-between; gap: .5rem; color: var(--beui-foreground); cursor: pointer; }
.be-smorph-item:disabled { pointer-events: none; opacity: .5; cursor: default; }
.be-smorph-item-body { display: flex; min-width: 0; flex: 1 1 0%; align-items: center; gap: .5rem; }
.be-smorph-check { flex: none; }
</style>
