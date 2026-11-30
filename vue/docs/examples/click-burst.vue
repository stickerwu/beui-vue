<script setup lang="ts">
import { ClickBurst, easeOut, pressSpring, useReducedMotion } from 'beui-vue'
import { motion } from 'motion-v'
import { shallowRef } from 'vue'

// The fill swells out from the centre; the check draws in as it lands.
const FILL = { duration: 0.24, ease: easeOut } as const
const CHECK_IN = { duration: 0.26, ease: easeOut, delay: 0.08 } as const
const OUT = { duration: 0.14, ease: easeOut } as const

const reduce = useReducedMotion()
const done = shallowRef(false)
</script>

<template>
  <div class="burst-demo">
    <!-- Bursts when it is ticked, not when it is unticked. -->
    <ClickBurst :enabled="!done" origin="center" :count="14" :spread="44">
      <motion.button
        type="button"
        class="burst-check"
        :class="{ 'burst-check-on': done }"
        :aria-pressed="done"
        aria-label="Done"
        :while-press="reduce ? undefined : { scale: 0.92 }"
        :transition="pressSpring"
        @click="done = !done"
      >
        <motion.span
          aria-hidden="true"
          class="burst-fill"
          :initial="false"
          :animate="reduce ? { opacity: done ? 1 : 0 } : { opacity: done ? 1 : 0, scale: done ? 1 : 0.5 }"
          :transition="done ? FILL : OUT"
        />
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" class="burst-svg">
          <!-- A new key on each tick, so the white check draws in fresh; unticked it rests as a muted check. -->
          <motion.path
            :key="done ? 'done' : 'idle'"
            d="M5 12.5l4.5 4.5L19 7.5"
            :stroke="done ? 'white' : 'currentColor'"
            stroke-width="2.4"
            stroke-linecap="round"
            stroke-linejoin="round"
            :class="done ? undefined : 'burst-muted'"
            :initial="done && !reduce ? { pathLength: 0 } : false"
            :animate="{ pathLength: 1 }"
            :transition="CHECK_IN"
          />
        </svg>
      </motion.button>
    </ClickBurst>
    <p class="burst-hint">{{ done ? 'Click to undo' : 'Click to tick' }}</p>
  </div>
</template>

<style scoped>
.burst-demo { display: flex; flex-direction: column; align-items: center; gap: .75rem; }
.burst-check { position: relative; box-sizing: border-box; display: grid; width: 3.5rem; height: 3.5rem; place-items: center; margin: 0; padding: 0; border: 1px solid var(--beui-border); border-radius: 9999px; background: none; color: var(--beui-foreground); font: inherit; outline: none; cursor: pointer; transition: border-color .2s cubic-bezier(.4, 0, .2, 1); }
.burst-check-on { border-color: oklch(69.6% 0.17 162.48); }
.burst-check:focus-visible { box-shadow: 0 0 0 2px var(--beui-background), 0 0 0 4px var(--beui-ring); }
.burst-fill { position: absolute; inset: 0; border-radius: 9999px; background: oklch(69.6% 0.17 162.48); }
.burst-svg { position: relative; width: 1.5rem; height: 1.5rem; pointer-events: none; }
.burst-muted { color: var(--beui-muted-foreground); }
.burst-hint { margin: 0; color: var(--beui-muted-foreground); font-size: .75rem; line-height: 1rem; }
@media (hover: hover) {
  .burst-check:not(.burst-check-on):hover { border-color: var(--beui-border-strong); }
}
</style>
