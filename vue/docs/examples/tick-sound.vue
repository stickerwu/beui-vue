<script setup lang="ts">
import { tickSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Tick" :sounds="[tickSound]" />
</template>
