<script setup lang="ts">
import { successSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Success" :sounds="[successSound]" />
</template>
