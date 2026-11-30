<script setup lang="ts">
import { snapSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Snap" :sounds="[snapSound]" />
</template>
