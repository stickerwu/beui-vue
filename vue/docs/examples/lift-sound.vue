<script setup lang="ts">
import { liftSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Lift" :sounds="[liftSound]" />
</template>
