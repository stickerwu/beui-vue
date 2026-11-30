<script setup lang="ts">
import { checkSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Check" :sounds="[checkSound]" />
</template>
