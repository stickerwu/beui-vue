<script setup lang="ts">
import { shallowRef } from 'vue'
import { PasswordReveal } from 'beui-vue'
import { useAutoplay } from './use-autoplay'

const text = shallowRef('demo-pass-123')
const visible = shallowRef(false)
const { stage, on } = useAutoplay(() => { if (text.value === 'demo-pass-123') visible.value = !visible.value }, 1800)
</script>

<template>
  <div ref="stage" v-on="on" style="width: 16rem; max-width: 100%">
    <PasswordReveal sound v-model="text" v-model:visible="visible" placeholder="Enter a value" />
  </div>
</template>
