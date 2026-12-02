<script setup lang="ts">
import { Button, ContextMeter } from 'beui-vue'
import { computed, onBeforeUnmount, ref } from 'vue'

const limit = 200_000
const messages = ref(84_000)
const compacting = ref(false)
const messageRoom = limit - 6_200 - 14_800 - 38_500
const segments = computed(() => [
  { key: 'system', label: 'System prompt', tokens: 6_200 },
  { key: 'tools', label: 'Tools', tokens: 14_800 },
  { key: 'files', label: 'Files', tokens: 38_500 },
  { key: 'messages', label: 'Messages', tokens: messages.value },
])

let timer: ReturnType<typeof setTimeout> | undefined
function compact() {
  compacting.value = true
  timer = setTimeout(() => {
    messages.value = 9_000
    compacting.value = false
  }, 900)
}
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <div class="demo">
    <ContextMeter :segments="segments" :limit="limit" :compacting="compacting" :on-compact="compact" />
    <Button variant="ghost" size="sm" :disabled="messages >= messageRoom"
      @click="messages = Math.min(messages + 18_000, messageRoom)">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <path d="M12 5v14m-7-7h14" />
      </svg>
      Add message
    </Button>
  </div>
</template>

<style scoped>
.demo { display: flex; min-height: 18rem; align-items: end; gap: .5rem; }
</style>
