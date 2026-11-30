<script setup lang="ts">
import { deleteSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Delete" :sounds="[deleteSound]" />
</template>
