<script setup lang="ts">
import { SoundProvider, successSound, tapSound, useSound } from 'beui-vue'
import { defineComponent, h } from 'vue'

// useSound reads the nearest SoundProvider, so the button that plays the sounds is a child component.
const SaveButton = defineComponent({
  setup() {
    const tap = useSound(tapSound)
    const success = useSound(successSound)
    return () => h('button', {
      type: 'button',
      class: 'sound-button',
      onPointerdown: () => tap(),
      onClick: () => window.setTimeout(() => success(), 400),
    }, 'Save changes')
  },
})
</script>

<template>
  <!-- One provider sets the volume for every sound, and :enabled="false" mutes them. -->
  <SoundProvider :volume="0.8">
    <SaveButton />
  </SoundProvider>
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
