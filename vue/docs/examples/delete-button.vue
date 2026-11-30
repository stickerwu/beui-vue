<script setup lang="ts">
import { DeleteButton } from 'beui-vue'
import { useAutoplay } from './use-autoplay'

// Press the bin, then the tick, then let the spinner and check play out. While those show there is
// no button to press, so the loop just waits.
function tick(): void {
  const pill = stage.value
  const button = pill?.querySelector<HTMLButtonElement>('button[aria-label="Confirm delete"]')
    ?? pill?.querySelector<HTMLButtonElement>('button[aria-label="Delete"]')
  button?.click()
}
const { stage, on } = useAutoplay(tick, 1500)
</script>

<template>
  <div ref="stage" v-on="on">
    <DeleteButton sound />
  </div>
</template>
