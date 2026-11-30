<script setup lang="ts">
import { WaveReveal } from 'beui-vue'
import { shallowRef } from 'vue'

const sent = shallowRef(false)
</script>

<template>
  <!-- The wave leaves from wherever the button was pressed. -->
  <WaveReveal :revealed="sent" class="card">
    <div class="screen">
      <p class="title">Invite your team</p>
      <button type="button" class="action primary" @click="sent = true">Send invite</button>
    </div>
    <template #revealedContent>
      <div class="screen">
        <p class="title">Invite sent</p>
        <button type="button" class="action" @click="sent = false">Done</button>
      </div>
    </template>
  </WaveReveal>
</template>

<style scoped>
.card { width: 18rem; border: 1px solid var(--beui-border); border-radius: 1rem; }
.screen { display: flex; flex-direction: column; gap: .75rem; padding: 1.25rem; }
.title { margin: 0; font-size: .875rem; font-weight: 500; }
.action { height: 2.5rem; border: 1px solid var(--beui-border); border-radius: 9999px; background: transparent; color: inherit; font: inherit; font-size: .875rem; }
.action.primary { border: 0; background: var(--beui-primary); color: var(--beui-primary-foreground); }
</style>
