<script setup lang="ts">
import { shallowRef } from 'vue'
import { StarRating } from 'beui-vue'

const rating = shallowRef(0)
</script>

<template>
  <StarRating v-model="rating" :size="28" />
</template>
