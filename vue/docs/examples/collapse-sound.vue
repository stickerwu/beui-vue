<script setup lang="ts">
import { collapseSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Collapse" :sounds="[collapseSound]" />
</template>
