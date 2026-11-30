<script setup lang="ts">
import { heartSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Heart" :sounds="[heartSound]" />
</template>
