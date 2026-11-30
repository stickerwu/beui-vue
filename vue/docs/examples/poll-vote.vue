<script setup lang="ts">
import { shallowRef } from 'vue'
import { PollVote } from 'beui-vue'
import { useAutoplay } from './use-autoplay'

const OPTIONS = [
  { id: 'springs', label: 'Springs', votes: 42 },
  { id: 'curves', label: 'Easing curves', votes: 27 },
  { id: 'both', label: 'Both, it depends', votes: 31 },
]
// Vote, move the vote, clear; then vote again.
const STEPS = [null, 'springs', 'both', null, 'curves', null]

const step = shallowRef(0)
const { stage, on } = useAutoplay(() => { step.value = (step.value + 1) % STEPS.length }, 1800)

function vote(next: string | null) {
  step.value = Math.max(0, STEPS.indexOf(next))
}
</script>

<template>
  <div ref="stage" v-on="on" class="poll-stage">
    <PollVote sound :options="OPTIONS" :model-value="STEPS[step]" @update:model-value="vote" />
  </div>
</template>

<style scoped>
.poll-stage { width: 18rem; }
</style>
