<script setup lang="ts">
import { starSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Star" :sounds="[starSound]" />
</template>
