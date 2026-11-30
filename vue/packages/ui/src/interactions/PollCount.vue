<script setup lang="ts">
import { animate } from 'motion-v'
import { onBeforeUnmount, shallowRef, watch } from 'vue'
import { easeOut } from '../core/motion'

/** A number that counts up (or down) to its value. Internal to `PollVote`: not exported from the package. */
const props = defineProps<{
  value: number
  /** Seconds to wait before counting. */
  delay: number
  /** Jump straight to the value. */
  reduce: boolean
  /** Turns the rounded number into the text shown. */
  format: (value: number) => string
}>()

const COUNT = { duration: 0.7, ease: easeOut } as const
const shown = shallowRef(props.value)
let controls: { stop: () => void } | undefined
watch(() => [props.value, props.delay, props.reduce] as const, ([value, delay, reduce]) => {
  controls?.stop()
  controls = animate(shown.value, value, {
    ...(reduce ? { duration: 0 } : { ...COUNT, delay }),
    onUpdate: (current: number) => { shown.value = current },
  })
})
onBeforeUnmount(() => controls?.stop())
</script>

<template>
  <span class="be-poll-count">{{ format(Math.round(shown)) }}</span>
</template>

<style scoped>
.be-poll-count { font-variant-numeric: tabular-nums; }
</style>
