<script setup lang="ts">
import { revealSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Reveal" :sounds="[revealSound]" />
</template>
