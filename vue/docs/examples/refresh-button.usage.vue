<script setup lang="ts">
import { RefreshButton } from 'beui-vue'

async function refresh() {
  // Replace with your refetch; the arrows spin until it settles.
  await new Promise(resolve => setTimeout(resolve, 1200))
}
</script>

<template>
  <RefreshButton :on-refresh="refresh" />
</template>
