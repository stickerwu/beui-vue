<script setup lang="ts">
import { connectSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Connect" :sounds="[connectSound]" />
</template>
