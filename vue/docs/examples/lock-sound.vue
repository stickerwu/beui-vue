<script setup lang="ts">
import { lockSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Lock" :sounds="[lockSound]" />
</template>
