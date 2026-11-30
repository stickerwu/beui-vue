<script setup lang="ts">
import { PollVote } from 'beui-vue'

const OPTIONS = [
  { id: 'springs', label: 'Springs', votes: 42 },
  { id: 'curves', label: 'Easing curves', votes: 27 },
  { id: 'both', label: 'Both, it depends', votes: 31 },
]
</script>

<template>
  <div style="width: 18rem">
    <PollVote :options="OPTIONS" />
  </div>
</template>
