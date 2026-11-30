<script setup lang="ts">
import { DownloadButton } from 'beui-vue'

async function download(report: (progress: number) => void) {
  // Replace with your download; report progress from 0 to 1.
  for (let step = 1; step <= 10; step++) {
    await new Promise(resolve => setTimeout(resolve, 150))
    report(step / 10)
  }
}
</script>

<template>
  <DownloadButton :on-download="download" />
</template>
