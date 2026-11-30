<script setup lang="ts">
import { whisperSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Whisper" :sounds="[whisperSound]" />
</template>
