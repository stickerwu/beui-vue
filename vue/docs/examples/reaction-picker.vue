<script setup lang="ts">
import { ReactionPicker } from 'beui-vue'
import { useAutoplay } from './use-autoplay'

// The reactions the loop picks, in turn.
const PICKS = ['Love', 'Fire', 'Party', 'Like']

// One tick opens the tray, the next picks a reaction.
let pick = 0
const { stage, on } = useAutoplay(() => {
  const root = stage.value
  const label = PICKS[pick % PICKS.length]
  const option = root?.querySelector<HTMLButtonElement>(`[role="group"] button[aria-label="${label}"]`)
  if (option) {
    pick++
    option.click()
  } else {
    root?.querySelector<HTMLButtonElement>('button[aria-haspopup="true"]')?.click()
  }
}, 1300)
</script>

<template>
  <!-- Room above for the tray to open into. -->
  <div ref="stage" v-on="on" class="reaction-stage">
    <ReactionPicker sound :count="24" />
  </div>
</template>

<style scoped>
.reaction-stage { padding-top: 3rem; }
</style>
