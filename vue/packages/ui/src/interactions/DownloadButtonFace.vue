<script setup lang="ts">
/**
 * The download button's content, the icon and the morphing label. DownloadButton draws it twice,
 * identically: in ink on the button, and in white on the fill, clipped to the progress.
 */
import { motion } from 'motion-v'
import { computed } from 'vue'
import { easeIn, easeOut, pressSpring } from '../core/motion'
import TextMorph from './TextMorph.vue'

const props = defineProps<{
  /** Where the download is. */
  phase: 'idle' | 'downloading' | 'done'
  /** The label for the phase. */
  label: string
  /** Progress, 0 to 100, shown while downloading. */
  percent: number
  /** Drop movement, keep fades. */
  reduce: boolean
  /** The white copy on the fill, hidden from assistive tech. */
  onFill?: boolean
}>()

const FADE = { duration: 0.16, ease: easeOut } as const
// While it works, an arrow keeps dropping into the tray.
const DROP = { duration: 0.9, ease: easeIn, repeat: Number.POSITIVE_INFINITY, times: [0, 0.6, 1] } as const

const done = computed(() => props.phase === 'done')
const dropping = computed(() => props.phase === 'downloading' && !props.reduce)
</script>

<template>
  <motion.span
    class="be-download-face"
    :aria-hidden="onFill || undefined"
    :initial="false"
    :animate="{ opacity: done ? 0 : 1, scale: done && !reduce ? 0.9 : 1 }"
    :transition="done ? FADE : { ...FADE, delay: 0.12 }"
  >
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="be-download-face-icon">
      <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
      <motion.g :initial="false" :animate="dropping ? { y: [-12, 0, 3], opacity: [0, 1, 0] } : { y: 0, opacity: 1 }" :transition="dropping ? DROP : pressSpring">
        <path d="M12 3v11" />
        <path d="M7.5 9.5L12 14l4.5-4.5" />
      </motion.g>
    </svg>
    <span class="be-download-face-text">
      <TextMorph>{{ label }}</TextMorph>
      <!-- A fixed slot, so the label never shifts as the number grows. -->
      <motion.span v-if="phase === 'downloading'" class="be-download-face-percent" :initial="{ opacity: 0 }" :animate="{ opacity: 1 }" :transition="FADE">{{ percent }}%</motion.span>
    </span>
  </motion.span>
</template>

<style scoped>
.be-download-face { display: flex; align-items: center; justify-content: center; gap: .5rem; white-space: nowrap; }
.be-download-face-icon { width: 1rem; height: 1rem; flex-shrink: 0; overflow: hidden; }
.be-download-face-text { display: inline-flex; align-items: center; gap: .25rem; }
.be-download-face-percent { display: inline-block; width: 4ch; text-align: left; font-variant-numeric: tabular-nums; }
</style>
