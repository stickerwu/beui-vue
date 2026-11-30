<script setup lang="ts">
import { disconnectSound, useSound } from 'beui-vue'

const play = useSound(disconnectSound)
</script>

<template>
  <button type="button" class="sound-button" @click="play()">Disconnect</button>
</template>

<style scoped>
.sound-button {
  display: inline-flex; height: 2.25rem; align-items: center; border-radius: 9999px; border: 1px solid var(--beui-border);
  background: var(--beui-card); padding: 0 1rem; font: inherit; font-size: .875rem; line-height: 1.25rem; font-weight: 500;
  color: var(--beui-foreground); cursor: pointer;
  transition: color .15s cubic-bezier(.4, 0, .2, 1), background-color .15s cubic-bezier(.4, 0, .2, 1), border-color .15s cubic-bezier(.4, 0, .2, 1);
}
.sound-button:hover { background: var(--beui-muted); }
</style>
