<script setup lang="ts">
import { shallowRef } from 'vue'
import { LockToggle } from 'beui-vue'
import { useAutoplay } from './use-autoplay'

const locked = shallowRef(true)
const { stage, on } = useAutoplay(() => { locked.value = !locked.value }, 1600)
</script>

<template>
  <div ref="stage" v-on="on">
    <LockToggle sound v-model:locked="locked" />
  </div>
</template>
