<script setup lang="ts">
import { typeSound, useSound } from 'beui-vue'

const play = useSound(typeSound)

// One keystroke sound per printable key, Space and Backspace.
function onKeydown(event: KeyboardEvent) {
  if (event.key.length === 1 || event.key === 'Backspace') play()
}
</script>

<template>
  <input class="sound-input" aria-label="Message" placeholder="Type a message" @keydown="onKeydown">
</template>

<style scoped>
.sound-input {
  box-sizing: border-box; height: 2.25rem; width: 16rem; border-radius: 9999px; border: 1px solid var(--beui-border); background: var(--beui-card);
  padding: 0 1rem; font: inherit; font-size: .875rem; line-height: 1.25rem; color: var(--beui-foreground); outline: none;
}
.sound-input::placeholder { color: var(--beui-muted-foreground); }
.sound-input:focus-visible { box-shadow: 0 0 0 2px var(--beui-ring); }
</style>
