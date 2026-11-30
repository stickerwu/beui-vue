<script setup lang="ts">
import { popSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Pop" :sounds="[popSound]" />
</template>
