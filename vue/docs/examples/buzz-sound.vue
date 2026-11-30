<script setup lang="ts">
import { buzzSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Buzz" :sounds="[buzzSound]" />
</template>
