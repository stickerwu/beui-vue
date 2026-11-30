<script setup lang="ts">
// One sound on its own page: a single large pad.
import type { Sound } from 'beui-vue'
import { computed } from 'vue'
import SoundPad from './SoundPad.vue'
import { useSoundPad } from './sound-pad'

const props = defineProps<{
  name: string
  /** Played in turn on each press; toggle alternates on and off. */
  sounds: Sound[]
}>()

const pad = useSoundPad(() => props.sounds)
const label = computed(() => (props.sounds.length > 1 ? `${props.name} (${pad.sound.value.name.toLowerCase()})` : props.name))
</script>

<template>
  <div class="sound-preview">
    <SoundPad class="sound-preview-pad" :name="label" :sound="pad.sound.value" :pulse="pad.pulse.value" @press="pad.play" />
  </div>
</template>

<style scoped>
.sound-preview { display: flex; width: 100%; justify-content: center; padding: 0 1rem; box-sizing: border-box; }
.sound-preview-pad { width: 100%; max-width: 24rem; }
</style>
