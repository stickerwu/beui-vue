<script setup lang="ts">
import { ResendButton } from 'beui-vue'

async function resend() {
  const response = await fetch('/api/otp/resend', { method: 'POST' })
  if (!response.ok) throw new Error('Could not resend code')
}
</script>

<template>
  <ResendButton :on-resend="resend" />
</template>
