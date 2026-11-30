<script setup lang="ts">
import { disconnectSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Disconnect" :sounds="[disconnectSound]" />
</template>
