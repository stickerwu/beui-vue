<script setup lang="ts">
import { warningSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Warning" :sounds="[warningSound]" />
</template>
