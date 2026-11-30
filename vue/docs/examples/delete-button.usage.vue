<script setup lang="ts">
import { DeleteButton } from 'beui-vue'

async function remove() {
  // Replace with your own request; Deleting shows until it settles.
  await new Promise(resolve => setTimeout(resolve, 800))
}
</script>

<template>
  <DeleteButton :on-delete="remove" />
</template>
