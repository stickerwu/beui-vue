<script setup lang="ts">
import { openSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Open" :sounds="[openSound]" />
</template>
