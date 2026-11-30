<script setup lang="ts">
import { toggleOffSound, toggleOnSound, useSound } from 'beui-vue'
import { ref } from 'vue'

const on = ref(false)
const playOn = useSound(toggleOnSound)
const playOff = useSound(toggleOffSound)

function toggle() {
  if (on.value) playOff()
  else playOn()
  on.value = !on.value
}
</script>

<template>
  <button type="button" class="sound-toggle" :aria-pressed="on" @click="toggle">{{ on ? 'On' : 'Off' }}</button>
</template>

<style scoped>
.sound-toggle {
  display: inline-flex; height: 2.25rem; align-items: center; border-radius: 9999px; border: 1px solid var(--beui-border);
  background: var(--beui-card); padding: 0 1rem; font: inherit; font-size: .875rem; line-height: 1.25rem; font-weight: 500;
  color: var(--beui-foreground); cursor: pointer;
  transition: color .15s cubic-bezier(.4, 0, .2, 1), background-color .15s cubic-bezier(.4, 0, .2, 1), border-color .15s cubic-bezier(.4, 0, .2, 1);
}
.sound-toggle[aria-pressed='true'] { border-color: var(--beui-primary); background: var(--beui-primary); color: var(--beui-primary-foreground); }
</style>
