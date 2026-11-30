<script setup lang="ts">
import { computed } from 'vue'
import { countIcons, type CountIconName } from './count-icons'

/** A lucide icon for the counting and choosing interactions. Internal: not exported from the package. */
const props = withDefaults(defineProps<{ name: CountIconName, size?: number | string, strokeWidth?: number | string }>(), { size: 16, strokeWidth: 2 })
const markup = computed(() => countIcons[props.name])
</script>

<template>
  <svg xmlns="http://www.w3.org/2000/svg" :width="size" :height="size" viewBox="0 0 24 24" fill="none" stroke="currentColor" :stroke-width="strokeWidth" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="flex: none" v-html="markup" />
</template>
