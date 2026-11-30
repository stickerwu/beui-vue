<script setup lang="ts">
import { swipeSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Swipe" :sounds="[swipeSound]" />
</template>
