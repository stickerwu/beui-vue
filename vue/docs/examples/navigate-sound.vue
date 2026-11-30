<script setup lang="ts">
import { navigateSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Navigate" :sounds="[navigateSound]" />
</template>
