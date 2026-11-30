<script setup lang="ts">
import { bubbleSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Bubble" :sounds="[bubbleSound]" />
</template>
