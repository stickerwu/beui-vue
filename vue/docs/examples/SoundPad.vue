<script setup lang="ts">
// A card that plays a sound when pressed and draws its waveform. Same frame as the site's component
// cards: a borderless card with an inset stage (rounded-3xl outside, rounded-2xl inside, 8px apart)
// and a name row. Mirrors components/previews/sounds/sound-pad.tsx.
import type { Sound } from 'beui-vue'
import { computed } from 'vue'
import SoundWave from './SoundWave.vue'

const props = defineProps<{
  name: string
  /** The sound drawn in the waveform. */
  sound: Sound
  /** Bumped on every play to run the waveform animation. */
  pulse: number
  /** Keyboard shortcut shown in the corner. */
  keyHint?: string
}>()

const emit = defineEmits<{ press: [] }>()
defineSlots<{
  /** Replaces the plain name, for example with a link to the sound's page. */
  name?(): unknown
}>()

const milliseconds = computed(() => Math.round(props.sound.duration * 1000))
</script>

<template>
  <div class="sound-pad">
    <button type="button" class="sound-pad-press" :aria-label="`Play ${name}`" @click="emit('press')" />
    <div class="sound-pad-stage">
      <SoundWave :sound="sound" :pulse="pulse" />
      <kbd v-if="keyHint" class="sound-pad-key">{{ keyHint }}</kbd>
    </div>
    <div class="sound-pad-meta">
      <span class="sound-pad-name"><slot name="name">{{ name }}</slot></span>
      <span class="sound-pad-length">{{ milliseconds }} ms</span>
    </div>
  </div>
</template>

<style scoped>
.sound-pad {
  --sound-wave-rest: color-mix(in oklab, var(--beui-muted-foreground) 25%, transparent);
  position: relative; display: flex; flex-direction: column; border-radius: 1.5rem; background: var(--beui-card);
  transition: transform .15s cubic-bezier(.16, 1, .3, 1);
}
.sound-pad:hover { --sound-wave-rest: color-mix(in oklab, var(--beui-muted-foreground) 45%, transparent); }
:global(.dark .sound-pad) { --sound-wave-rest: color-mix(in oklab, var(--beui-muted-foreground) 35%, transparent); }
:global(.dark .sound-pad:hover) { --sound-wave-rest: color-mix(in oklab, var(--beui-muted-foreground) 55%, transparent); }
.sound-pad:has(button:active) { transform: scale(.98); }
@media (prefers-reduced-motion: reduce) { .sound-pad:has(button:active) { transform: scale(1); } }
.sound-pad-press { position: absolute; inset: 0; z-index: 10; border: 0; border-radius: 1.5rem; background: transparent; padding: 0; outline: none; cursor: pointer; }
.sound-pad-press:focus-visible { box-shadow: 0 0 0 2px var(--beui-background), 0 0 0 4px var(--beui-ring); }
.sound-pad-stage { pointer-events: none; position: relative; margin: .5rem .5rem 0; border-radius: 1rem; background: var(--beui-background); padding: 1.5rem 1.25rem; }
.sound-pad-key {
  position: absolute; top: .5rem; right: .5rem; display: none; width: 1.25rem; height: 1.25rem; align-items: center; justify-content: center;
  border-radius: 9999px; background: var(--beui-muted); font-family: var(--font-sans, inherit); font-size: 10px; font-weight: 500; text-transform: uppercase; color: var(--beui-muted-foreground);
}
@media (min-width: 40rem) { .sound-pad-key { display: inline-flex; } }
.sound-pad-meta { display: flex; min-width: 0; align-items: center; justify-content: space-between; gap: .5rem; padding: .875rem 1rem; }
.sound-pad-name {
  position: relative; z-index: 20; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  font-family: var(--font-display, inherit); font-size: 1rem; line-height: 1.5rem; font-weight: 500; letter-spacing: -.025em; word-spacing: .08em; color: var(--beui-foreground);
}
.sound-pad-length { pointer-events: none; flex-shrink: 0; white-space: nowrap; font-size: .75rem; line-height: 1rem; color: var(--beui-muted-foreground); font-variant-numeric: tabular-nums; }
</style>
