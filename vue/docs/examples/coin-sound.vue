<script setup lang="ts">
import { coinSound } from 'beui-vue'
import SoundPreviewPad from './SoundPreviewPad.vue'
</script>

<template>
  <SoundPreviewPad name="Coin" :sounds="[coinSound]" />
</template>
