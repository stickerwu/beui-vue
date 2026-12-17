<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { motion } from 'motion-v'
import { PinButton, layoutSpring, useReducedMotion } from 'beui-vue'
import { useAutoplay } from './use-autoplay'

const notes = ['Q3 roadmap', 'Launch checklist', 'Ideas backlog']
const pinned = shallowRef<string[]>([])
const reduce = useReducedMotion()
const rows = computed(() => [...pinned.value, ...notes.filter(note => !pinned.value.includes(note))])
function toggle(note: string, next: boolean) {
  const rest = pinned.value.filter(value => value !== note)
  pinned.value = next ? [note, ...rest] : rest
}
let step = 0
const { stage, on } = useAutoplay(() => {
  const note = notes[step++ % 4 < 2 ? 2 : 1]
  toggle(note, !pinned.value.includes(note))
}, 1600)
</script>

<template>
  <ul ref="stage" v-on="on" class="notes">
    <motion.li v-for="note in rows" :key="note" :layout="!reduce" :transition="layoutSpring">
      <span>{{ note }}</span>
      <PinButton sound :name="note" :show-label="false" :pinned="pinned.includes(note)" @update:pinned="toggle(note, $event)" />
    </motion.li>
  </ul>
</template>

<style scoped>
.notes { display: grid; gap: .375rem; width: min(16rem, 100%); padding: 0; margin: 0; list-style: none; }
.notes li { display: flex; align-items: center; justify-content: space-between; gap: .5rem; padding: .375rem .375rem .375rem .75rem; border: 1px solid var(--beui-border); border-radius: .75rem; font-size: .875rem; }
.notes span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
</style>
