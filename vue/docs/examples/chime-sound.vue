<script setup lang="ts">
import { chimeSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Chime" :sounds="[chimeSound]" />
</template>
