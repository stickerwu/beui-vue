<script setup lang="ts">
import { selectSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Select" :sounds="[selectSound]" />
</template>
