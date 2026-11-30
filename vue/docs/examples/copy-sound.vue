<script setup lang="ts">
import { copySound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Copy" :sounds="[copySound]" />
</template>
