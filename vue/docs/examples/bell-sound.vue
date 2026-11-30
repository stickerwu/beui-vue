<script setup lang="ts">
import { bellSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Bell" :sounds="[bellSound]" />
</template>
