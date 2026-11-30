<script setup lang="ts">
import { RefreshButton } from 'beui-vue'
import { useAutoplay } from './use-autoplay'

const { stage, on } = useAutoplay(() => stage.value?.querySelector('button')?.click(), 1500)
</script>

<template>
  <div ref="stage" v-on="on">
    <RefreshButton sound />
  </div>
</template>
