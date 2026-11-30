<script setup lang="ts">
import { motion } from 'motion-v'
import { computed, inject } from 'vue'
import { panelSpring } from '../../core/motion'
import MenuItemBase from './MenuItemBase.vue'
import { radioKey, useRoot } from './menu-shared'

// Stays open after a pick by default, so the check can be seen moving.
const props = withDefaults(defineProps<{ value: string; disabled?: boolean; closeOnSelect?: boolean; textValue?: string }>(), { closeOnSelect: false })
const emit = defineEmits<{ select: [] }>()
const root = useRoot('DropdownMenuRadioItem')
const group = inject(radioKey, null)
if (!group) throw new Error('DropdownMenuRadioItem must be used within <DropdownMenuRadioGroup>')
const radio = group
const checked = computed(() => radio.value.value === props.value)
function pick() {
  // A pick that closes the menu sounds through the close sweep instead.
  if (!props.closeOnSelect && !checked.value) root.playSelect()
  radio.select(props.value)
  emit('select')
}
</script>

<template>
  <MenuItemBase role="menuitemradio" :checked="checked" :disabled="disabled" :close-on-select="closeOnSelect" :text-value="textValue" @select="pick">
    <slot />
    <!-- The mark sits at the end of the row, never before the label. -->
    <span aria-hidden="true" class="be-menu-indicator">
      <motion.span
        :initial="false" :animate="root.reduce.value ? { opacity: checked ? 1 : 0 } : { opacity: checked ? 1 : 0, scale: checked ? 1 : 0.6 }"
        :transition="root.reduce.value ? { duration: 0.1 } : panelSpring" class="be-menu-check"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
      </motion.span>
    </span>
  </MenuItemBase>
</template>
