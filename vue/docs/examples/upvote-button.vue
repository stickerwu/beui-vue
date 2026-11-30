<script setup lang="ts">
import { shallowRef } from 'vue'
import { UpvoteButton } from 'beui-vue'
import { useAutoplay } from './use-autoplay'

const voted = shallowRef(false)
const { stage, on } = useAutoplay(() => { voted.value = !voted.value }, 2200)
</script>

<template>
  <div ref="stage" v-on="on">
    <UpvoteButton sound :count="482" v-model:voted="voted" />
  </div>
</template>
