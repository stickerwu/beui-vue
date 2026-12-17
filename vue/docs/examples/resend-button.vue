<script setup lang="ts">
import { ResendButton } from 'beui-vue'
import { useAutoplay } from './use-autoplay'

const { stage, on } = useAutoplay(() => stage.value?.querySelector('button')?.click(), 2000)
function send() {
  return new Promise<void>(resolve => window.setTimeout(resolve, 700))
}
</script>

<template>
  <div ref="stage" v-on="on">
    <ResendButton sound :seconds="5" :on-resend="send" />
  </div>
</template>
