<script setup lang="ts">
import { shallowRef } from 'vue'
import { LikeButton } from 'beui-vue'
import { useAutoplay } from './use-autoplay'

const liked = shallowRef(false)
const { stage, on } = useAutoplay(() => { liked.value = !liked.value }, 2000)
</script>

<template>
  <div ref="stage" v-on="on">
    <LikeButton sound :count="128" v-model:liked="liked" />
  </div>
</template>
