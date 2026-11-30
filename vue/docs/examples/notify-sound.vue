<script setup lang="ts">
import { notifySound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Notify" :sounds="[notifySound]" />
</template>
