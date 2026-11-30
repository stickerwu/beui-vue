<script setup lang="ts">
import { shutterSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Shutter" :sounds="[shutterSound]" />
</template>
