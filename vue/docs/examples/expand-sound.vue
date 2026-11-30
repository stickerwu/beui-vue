<script setup lang="ts">
import { expandSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Expand" :sounds="[expandSound]" />
</template>
