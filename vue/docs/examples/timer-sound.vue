<script setup lang="ts">
import { timerSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Timer" :sounds="[timerSound]" />
</template>
