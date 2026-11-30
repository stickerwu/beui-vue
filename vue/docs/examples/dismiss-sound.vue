<script setup lang="ts">
import { dismissSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Dismiss" :sounds="[dismissSound]" />
</template>
