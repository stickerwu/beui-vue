<script setup lang="ts">
import { VoiceNote, useReducedMotion } from 'beui-vue'
import { useAnimationFrame, useMotionValue } from 'motion-v'
import { shallowRef } from 'vue'

const level = useMotionValue(0)
const reduce = useReducedMotion()
const note = shallowRef<string>()

// Simulated syllables and pauses stand in for a real microphone level.
useAnimationFrame((time) => {
  if (reduce.value) return level.set(0.3)
  const t = time / 1000
  // Mostly speaking, with short breaths between phrases.
  const phrase = 0.55 + 0.45 * Math.sin(t * 0.9)
  const syllable = Math.max(0, Math.sin(t * 8.7 + Math.sin(t * 2.3)))
  level.set(0.1 + phrase * (0.18 + syllable ** 2 * 0.72))
})
</script>

<template>
  <div class="voice-note-demo">
    <VoiceNote
      :level="level"
      @record-start="note = undefined"
      @discard="note = 'Recording discarded.'"
      @send="ms => note = `Sent a ${Math.max(1, Math.round(ms / 1000))}s voice note.`"
    />
    <p class="note">{{ note }}</p>
  </div>
</template>

<style scoped>
.voice-note-demo { display: flex; width: 100%; max-width: 24rem; flex-direction: column; align-items: center; gap: .75rem; }
.note { height: 1rem; margin: 0; font-size: .75rem; line-height: 1rem; color: var(--beui-muted-foreground); }
</style>
