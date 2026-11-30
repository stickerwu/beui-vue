<script setup lang="ts">
import { closeSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Close" :sounds="[closeSound]" />
</template>
