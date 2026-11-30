<script setup lang="ts">
import { toggleOffSound, toggleOnSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Toggle" :sounds="[toggleOnSound, toggleOffSound]" />
</template>
