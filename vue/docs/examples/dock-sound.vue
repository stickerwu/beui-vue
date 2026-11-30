<script setup lang="ts">
import { dockSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Dock" :sounds="[dockSound]" />
</template>
