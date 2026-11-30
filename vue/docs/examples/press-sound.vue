<script setup lang="ts">
import { pressSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Press" :sounds="[pressSound]" />
</template>
