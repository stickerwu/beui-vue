<script setup lang="ts">
import { receiveSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Receive" :sounds="[receiveSound]" />
</template>
