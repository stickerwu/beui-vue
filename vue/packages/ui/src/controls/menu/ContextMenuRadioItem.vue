<script setup lang="ts">
import { computed, inject } from 'vue'
import ContextMenuItem from './ContextMenuItem.vue'
import { contextRadioKey } from './context-shared'

const props = withDefaults(defineProps<{ value: string; disabled?: boolean; closeOnSelect?: boolean; tone?: 'default' | 'destructive'; inset?: boolean; textValue?: string }>(), { closeOnSelect: true, tone: 'default' })
const emit = defineEmits<{ select: [] }>()
const group = inject(contextRadioKey, null)
if (!group) throw new Error('ContextMenuRadioItem must be used within <ContextMenuRadioGroup>')
const checked = computed(() => group.value.value === props.value)
</script>

<template>
  <ContextMenuItem role="menuitemradio" :aria-checked="checked" :disabled="disabled" :close-on-select="closeOnSelect" :tone="tone" :inset="inset" :text-value="textValue" @select="group.select(value); emit('select')">
    <slot />
    <!-- The mark sits at the end of the row, never before the label. -->
    <span aria-hidden="true" class="be-ctx-mark">
      <svg
        aria-hidden="true" class="be-ctx-radio-check" :data-checked="checked ? '' : undefined" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"
      ><path d="M20 6 9 17l-5-5" /></svg>
    </span>
  </ContextMenuItem>
</template>
