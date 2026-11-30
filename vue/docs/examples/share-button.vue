<script setup lang="ts">
import { ShareButton } from 'beui-vue'
import { useAutoplay } from './use-autoplay'

// Fan out, choose Copy link (the button only reports it, nothing is copied), let it fold back,
// repeat.
function tick(): void {
  const root = stage.value
  const copy = root?.querySelector<HTMLButtonElement>('button[aria-label="Copy link"]')
  if (copy) copy.click()
  else if (!root?.querySelector('button[aria-label="Copied"]')) {
    root?.querySelector<HTMLButtonElement>('button[aria-expanded]')?.click()
  }
}
const { stage, on } = useAutoplay(tick, 1300)
</script>

<template>
  <!-- Room above for the fan to open into. -->
  <div ref="stage" class="share-stage" v-on="on">
    <ShareButton sound />
  </div>
</template>

<style scoped>
.share-stage { padding-top: 5rem; }
</style>
