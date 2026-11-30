<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { AddToCart } from 'beui-vue'
import { useAutoplay } from './use-autoplay'

// Into the cart, up to three, and back out again.
const SEQUENCE = [1, 2, 3, 2, 1, 0]

const step = shallowRef(-1)
const { stage, on } = useAutoplay(() => { step.value = (step.value + 1) % SEQUENCE.length }, 1400)
const quantity = computed(() => (step.value < 0 ? 0 : SEQUENCE[step.value]))

// A click hands control back to the closest step in the loop.
function change(next: number) {
  const index = SEQUENCE.indexOf(next)
  step.value = index === -1 ? step.value : index
}
</script>

<template>
  <div ref="stage" v-on="on">
    <AddToCart sound :quantity="quantity" @update:quantity="change" />
  </div>
</template>
