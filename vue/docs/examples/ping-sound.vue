<script setup lang="ts">
import { pingSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Ping" :sounds="[pingSound]" />
</template>
