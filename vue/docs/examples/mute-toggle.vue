<script setup lang="ts">
import { MuteToggle } from 'beui-vue'
import { shallowRef } from 'vue'
import { useAutoplay } from './use-autoplay'

const muted = shallowRef(false)
const { stage, on } = useAutoplay(() => { muted.value = !muted.value }, 1600)
</script>

<template>
  <div ref="stage" v-on="on">
    <MuteToggle sound v-model:muted="muted" />
  </div>
</template>
