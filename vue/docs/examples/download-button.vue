<script setup lang="ts">
import { DownloadButton } from 'beui-vue'
import { useAutoplay } from './use-autoplay'

// Presses while it is busy are ignored, so the loop waits for each run.
const { stage, on } = useAutoplay(() => stage.value?.querySelector('button')?.click(), 1500)
</script>

<template>
  <div ref="stage" v-on="on">
    <DownloadButton sound />
  </div>
</template>
