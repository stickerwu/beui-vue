<script setup lang="ts">
import { shallowRef } from 'vue'
import { MessageStatus, type MessageStatusValue } from 'beui-vue'
import { useAutoplay } from './use-autoplay'

const STEPS: MessageStatusValue[] = ['sending', 'sent', 'delivered', 'read']

const step = shallowRef(0)
const { stage, on } = useAutoplay(() => { step.value = (step.value + 1) % STEPS.length }, 1200)
</script>

<template>
  <div ref="stage" v-on="on">
    <MessageStatus :status="STEPS[step]" show-label />
  </div>
</template>
