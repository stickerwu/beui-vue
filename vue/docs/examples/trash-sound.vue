<script setup lang="ts">
import { trashSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Trash" :sounds="[trashSound]" />
</template>
