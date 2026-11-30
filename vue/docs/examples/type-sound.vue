<script setup lang="ts">
import { typeSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Type" :sounds="[typeSound]" />
</template>
