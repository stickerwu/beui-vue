<script setup lang="ts">
import { shallowRef } from 'vue'
import { StarRating } from 'beui-vue'
import { useAutoplay } from './use-autoplay'

// Up and down the row, so both the fill wave and the drain show.
const SEQUENCE = [4, 2, 5, 3, 1]

const rating = shallowRef(0)
const { stage, on } = useAutoplay(() => {
  rating.value = SEQUENCE[(SEQUENCE.indexOf(rating.value) + 1) % SEQUENCE.length]
}, 1800)
</script>

<template>
  <div ref="stage" v-on="on">
    <StarRating sound v-model="rating" :size="28" />
  </div>
</template>
