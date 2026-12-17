<script setup lang="ts">
import { onBeforeUnmount, shallowRef } from 'vue'
import { ClapButton } from 'beui-vue'
import { useAutoplay } from './use-autoplay'

const limit = 12
const count = shallowRef(128)
const claps = shallowRef(0)
const timers = new Set<number>()
function schedule(run: () => void, delay: number) {
  const timer = window.setTimeout(() => { timers.delete(timer); run() }, delay)
  timers.add(timer)
}
const { stage, on } = useAutoplay(() => {
  const button = stage.value?.querySelector('button')
  if (!button) return
  if (claps.value >= limit) {
    button.click()
    schedule(() => { count.value -= claps.value; claps.value = 0 }, 1200)
    return
  }
  for (let i = 0; i < 3; i++) schedule(() => button.click(), 140 * i)
}, 2000)
onBeforeUnmount(() => { for (const timer of timers) window.clearTimeout(timer) })
</script>

<template>
  <div ref="stage" v-on="on" style="padding-top: 2.5rem">
    <ClapButton sound :max-claps="limit" v-model:count="count" v-model:claps="claps" />
  </div>
</template>
