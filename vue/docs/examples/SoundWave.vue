<script setup lang="ts">
// A sound's real waveform, drawn from an offline render. Each new `pulse` lights the bars and runs
// a playhead across for the sound's length.
import type { Sound } from 'beui-vue'
import { easeOut, useReducedMotion } from 'beui-vue'
import { motion } from 'motion-v'
import { computed } from 'vue'
import { BARS, useSoundPeaks } from './sound-pad'

const props = defineProps<{
  sound: Sound
  /** Bumped on every play to run the waveform animation. */
  pulse: number
}>()

const peaks = useSoundPeaks(() => props.sound)
const reduce = useReducedMotion()
// Short sounds still get a sweep the eye can follow.
const sweep = computed(() => Math.max(0.3, props.sound.duration))
const height = (index: number) => (peaks.value ? `${Math.max(6, peaks.value[index]! * 100)}%` : '6%')
</script>

<template>
  <div class="sound-wave">
    <div class="sound-wave-bars sound-wave-rest" :class="{ 'sound-wave-pending': !peaks }" aria-hidden="true">
      <span v-for="index in BARS" :key="index" class="sound-wave-bar" :style="{ height: height(index - 1) }" />
    </div>
    <motion.div
      v-if="pulse > 0"
      :key="pulse"
      class="sound-wave-layer"
      :initial="{ opacity: 1 }"
      :animate="{ opacity: 0 }"
      :transition="{ duration: sweep + 0.25, ease: [...easeOut] }"
    >
      <div class="sound-wave-bars sound-wave-lit" aria-hidden="true">
        <span v-for="index in BARS" :key="index" class="sound-wave-bar" :style="{ height: height(index - 1) }" />
      </div>
    </motion.div>
    <motion.div
      v-if="pulse > 0 && !reduce"
      :key="`head-${pulse}`"
      class="sound-wave-head"
      aria-hidden="true"
      :initial="{ x: '0%', opacity: 1 }"
      :animate="{ x: '100%', opacity: 0 }"
      :transition="{ duration: sweep, ease: 'linear', opacity: { duration: sweep, ease: [...easeOut] } }"
    >
      <span class="sound-wave-line" />
    </motion.div>
  </div>
</template>

<style scoped>
.sound-wave { position: relative; height: 2.5rem; width: 100%; overflow: hidden; }
.sound-wave-layer { position: absolute; inset: 0; }
.sound-wave-bars { position: absolute; inset: 0; display: flex; align-items: center; gap: 3px; }
.sound-wave-bar { min-height: 3px; flex: 1 1 0%; border-radius: 9999px; }
/* The pad sets --sound-wave-rest, so hovering it brightens the bars. */
.sound-wave-rest .sound-wave-bar {
  background: var(--sound-wave-rest, color-mix(in oklab, var(--beui-muted-foreground) 25%, transparent));
  transition: opacity .3s cubic-bezier(.4, 0, .2, 1), background-color .3s cubic-bezier(.4, 0, .2, 1);
}
.sound-wave-pending .sound-wave-bar { opacity: .5; }
.sound-wave-lit .sound-wave-bar { background: var(--beui-primary); }
.sound-wave-head { position: absolute; inset: 0 auto 0 0; width: 100%; }
.sound-wave-line { position: absolute; inset: 0 auto 0 0; width: 1px; background: var(--beui-primary); }
</style>
