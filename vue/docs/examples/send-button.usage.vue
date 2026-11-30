<script setup lang="ts">
import { SendButton } from 'beui-vue'

async function send() {
  // Replace with your request; Sending shows until it settles.
  await new Promise(resolve => setTimeout(resolve, 800))
}
</script>

<template>
  <SendButton :on-send="send" />
</template>
