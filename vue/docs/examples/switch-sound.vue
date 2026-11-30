<script setup lang="ts">
import { switchSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Switch" :sounds="[switchSound]" />
</template>
