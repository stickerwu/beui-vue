<script setup lang="ts">
import { unlockSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Unlock" :sounds="[unlockSound]" />
</template>
