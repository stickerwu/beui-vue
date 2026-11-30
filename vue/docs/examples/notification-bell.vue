<script setup lang="ts">
import { shallowRef } from 'vue'
import { NotificationBell } from 'beui-vue'
import { useAutoplay } from './use-autoplay'

const count = shallowRef(0)
// A few arrive, then they are read and the badge clears.
const { stage, on } = useAutoplay(() => { count.value = count.value < 3 ? count.value + 1 : 0 }, 1400)
</script>

<template>
  <div ref="stage" v-on="on">
    <NotificationBell sound v-model:count="count" />
  </div>
</template>
