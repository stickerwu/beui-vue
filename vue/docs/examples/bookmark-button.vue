<script setup lang="ts">
import { shallowRef } from 'vue'
import { BookmarkButton } from 'beui-vue'
import { useAutoplay } from './use-autoplay'

const saved = shallowRef(false)
const { stage, on } = useAutoplay(() => { saved.value = !saved.value }, 2000)
</script>

<template>
  <div ref="stage" v-on="on">
    <BookmarkButton sound v-model:saved="saved" />
  </div>
</template>
