<script setup lang="ts">
import { cameraSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Camera" :sounds="[cameraSound]" />
</template>
