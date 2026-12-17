<script setup lang="ts">
import { ref } from 'vue'
import { TaskCheck } from 'beui-vue'
import { useAutoplay } from './use-autoplay'

const tasks = ['Review the pull request', 'Write release notes', 'Ship the update']
const done = ref(tasks.map(() => false))
let step = 0
const { stage, on } = useAutoplay(() => {
  const at = step++ % (tasks.length * 2)
  const checking = at < tasks.length
  done.value[checking ? at : tasks.length * 2 - at - 1] = checking
}, 1000)
</script>

<template>
  <div ref="stage" v-on="on" style="display: grid; gap: .75rem; max-width: 100%">
    <TaskCheck v-for="(task, index) in tasks" :key="task" sound v-model:checked="done[index]">{{ task }}</TaskCheck>
  </div>
</template>
