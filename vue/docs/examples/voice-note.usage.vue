<script setup lang="ts">
import { VoiceNote } from 'beui-vue'

function onRecordStart() {
  // Start your MediaRecorder here and pass its level to `level`.
}
function onSend(durationMs: number) {
  // Stop the recorder and upload the clip; durationMs is its length.
  void durationMs
}
</script>

<template>
  <VoiceNote class="voice-note" @record-start="onRecordStart" @send="onSend" />
</template>

<style scoped>
.voice-note { max-width: 24rem; }
</style>
