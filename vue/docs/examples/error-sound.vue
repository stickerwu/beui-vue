<script setup lang="ts">
import { errorSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Error" :sounds="[errorSound]" />
</template>
