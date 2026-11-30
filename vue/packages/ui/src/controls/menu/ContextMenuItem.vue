<script setup lang="ts">
import { computed, useId, watch } from 'vue'
import MenuItemHighlight, { MENU_ITEM_CLASS } from './MenuItemHighlight.vue'
import { useContextRoot } from './context-shared'
import './menu.css'

const props = withDefaults(defineProps<{
  /** Dims the item and skips it in keyboard navigation. Default: false */
  disabled?: boolean
  /** Closes the menu after the item is chosen. Default: true */
  closeOnSelect?: boolean
  /** Colors the item red for destructive actions. Default: "default" */
  tone?: 'default' | 'destructive'
  /** Adds left padding so the text lines up with items that have an icon. Default: false */
  inset?: boolean
  /** Text matched by typeahead, when the item's own text is not plain. */
  textValue?: string
  role?: 'menuitem' | 'menuitemcheckbox' | 'menuitemradio'
  ariaChecked?: boolean
}>(), { closeOnSelect: true, tone: 'default', role: 'menuitem', ariaChecked: undefined })
const emit = defineEmits<{ select: [] }>()

const root = useContextRoot('ContextMenuItem')
const id = useId()
// The highlight belongs to an enabled row only, decided in this render.
const highlighted = computed(() => root.activeId.value === id && !props.disabled)
// A row that turns disabled while it is the active one drops the cursor instead
// of waiting to be ignored, so re-enabling it later cannot revive the highlight.
watch(() => props.disabled, disabled => {
  if (disabled && root.activeId.value === id) root.setActiveId(null)
})

function onClick() {
  if (props.disabled) return
  emit('select')
  if (props.closeOnSelect) root.setOpen(false)
}
function onPointermove(event: PointerEvent) {
  if (!props.disabled && event.pointerType !== 'touch') (event.currentTarget as HTMLElement).focus()
}
</script>

<template>
  <button
    :id="id" type="button" :role="role" :aria-checked="role === 'menuitem' ? undefined : ariaChecked" :disabled="disabled"
    data-menu-item="" :data-level="root.menuId" :data-disabled="disabled ? '' : undefined" :data-text-value="textValue" tabindex="-1"
    :class="[MENU_ITEM_CLASS, 'be-ctx-item']" :data-tone="tone" :data-inset="inset ? '' : undefined"
    @focus="root.setActiveId(id)" @pointermove="onPointermove" @click="onClick"
  >
    <MenuItemHighlight
      v-if="highlighted" :layout-id="`${root.menuId}-active`" :tone="tone" :reduce="root.reduce.value" :instant="!root.glide.value"
    />
    <slot />
  </button>
</template>
