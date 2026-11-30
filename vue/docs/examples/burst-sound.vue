<script setup lang="ts">
import { burstSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Burst" :sounds="[burstSound]" />
</template>
