<script setup lang="ts">
import { shallowRef } from 'vue'
import { TextMorph } from 'beui-vue'
import { useAutoplay } from './use-autoplay'

// Pairs that share letters, so the morph has something to keep.
const WORDS = ['Plan', 'Planning', 'Planned', 'Ship', 'Shipping', 'Shipped']

const index = shallowRef(0)
const { stage, on } = useAutoplay(() => { index.value = (index.value + 1) % WORDS.length }, 1600)
</script>

<template>
  <div ref="stage" v-on="on">
    <p class="morph-demo-word"><TextMorph>{{ WORDS[index] }}</TextMorph></p>
  </div>
</template>

<style scoped>
.morph-demo-word { margin: 0; font-size: 1.875rem; line-height: 2.25rem; font-weight: 500; letter-spacing: -0.025em; color: var(--beui-foreground); }
</style>
