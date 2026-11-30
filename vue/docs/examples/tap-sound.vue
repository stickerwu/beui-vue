<script setup lang="ts">
import { tapSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Tap" :sounds="[tapSound]" />
</template>
