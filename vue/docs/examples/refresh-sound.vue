<script setup lang="ts">
import { refreshSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Refresh" :sounds="[refreshSound]" />
</template>
