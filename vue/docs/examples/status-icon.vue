<script setup lang="ts">
import { ActionSwapRollText, StatusIcon, useReducedMotion, type StatusIconStatus } from 'beui-vue'
import { motion } from 'motion-v'
import { computed, shallowRef } from 'vue'
// The pill and its spring are the library's own, not part of its public surface.
import ClipResizeFrame from '../../packages/ui/src/agents/ClipResizeFrame.vue'
import { morphSpring } from '../../packages/ui/src/core/motion'
import { useAutoplay } from './use-autoplay'

// Every result is reached from a sync, as it would be in an app.
const SEQUENCE: { status: StatusIconStatus, text: string }[] = [
  { status: 'syncing', text: 'Syncing changes' },
  { status: 'success', text: 'All changes saved' },
  { status: 'syncing', text: 'Syncing changes' },
  { status: 'warning', text: '2 files need review' },
  { status: 'syncing', text: 'Syncing changes' },
  { status: 'error', text: 'Could not reach the server' },
  { status: 'idle', text: 'Waiting for changes' },
]

const step = shallowRef(0)
const reduce = useReducedMotion()
// Long enough for a result to land and be read before the next sync.
const { stage, on } = useAutoplay(() => { step.value = (step.value + 1) % SEQUENCE.length }, 1900)
const current = computed(() => SEQUENCE[step.value])
</script>

<template>
  <div ref="stage" v-on="on">
    <!-- The pill fits its text: as the status changes, both ends spring in or out from the centre,
         with a clip, so its width never animates. -->
    <ClipResizeFrame axis="x" :radius="999" content-class="status-content">
      <!-- Icon and text slide to their new places on the same spring as the ends, so they keep
           their distance from the edges instead of jumping when the text changes length. -->
      <motion.span :layout="reduce ? false : 'position'" :transition="morphSpring" class="status-icon">
        <StatusIcon :status="current.status" decorative />
      </motion.span>
      <motion.span :layout="reduce ? false : 'position'" :transition="morphSpring" aria-live="polite" class="status-text">
        <ActionSwapRollText :value="current.text">{{ current.text }}</ActionSwapRollText>
      </motion.span>
    </ClipResizeFrame>
  </div>
</template>

<style scoped>
.status-icon { display: flex; }
.status-text { color: var(--beui-foreground); }
:deep(.status-content) { display: flex; align-items: center; gap: .625rem; padding: .5rem 1rem .5rem .625rem; font-size: .875rem; line-height: 1.25rem; }
</style>
