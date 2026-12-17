<script setup lang="ts">
import { LiquidActionMenu, type LiquidActionItem } from 'beui-vue'
import { shallowRef } from 'vue'

const fileInput = shallowRef<HTMLInputElement | null>(null)
const actions: LiquidActionItem[] = [
  { id: 'upload', label: 'Upload file', onSelect: () => fileInput.value?.click() },
  { id: 'share', label: 'Copy link', onSelect: () => navigator.clipboard.writeText(location.href) },
]
</script>

<template>
  <input ref="fileInput" type="file" hidden>
  <LiquidActionMenu :items="actions" />
</template>
