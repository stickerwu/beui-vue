<script setup lang="ts">
import { inject, onScopeDispose, provide, toRef, watch } from 'vue'
import { registerSoundSettings, type SoundSettingsEntry } from '../core/audio-context'
import { soundSettingsKey } from './use-sound'

/**
 * App-wide sound settings. `enabled=false` mutes every beUI sound, from component `sound` props and
 * `useSound` to the games, Wheel Picker and Bookshelf, and `volume` scales them all. Without a
 * provider, sounds play at full volume. A nested provider overrides the one around it.
 */
const props = withDefaults(defineProps<{
  /** False mutes every beUI sound under the provider. Default: true. */
  enabled?: boolean
  /** 0 to 1, scales every beUI sound. Default: 1. */
  volume?: number
}>(), { enabled: true, volume: 1 })

defineSlots<{ default?(): unknown }>()

const depth = (inject(soundSettingsKey, null)?.depth ?? 0) + 1
provide(soundSettingsKey, { depth, enabled: toRef(props, 'enabled'), volume: toRef(props, 'volume') })

// Module-level as well (core/audio-context.ts), so players outside components (the games, Wheel
// Picker, Bookshelf) and a bare `sound.play()` obey it too. It registers while the component is
// set up, not once it has mounted, so the sounds of children that play on mount already obey it.
// Nothing registers during SSR.
const entry: SoundSettingsEntry = { depth, enabled: props.enabled, volume: props.volume }
const registration = typeof window === 'undefined' ? null : registerSoundSettings(entry)
watch(
  () => [props.enabled, props.volume] as const,
  ([enabled, volume]) => {
    Object.assign(entry, { enabled, volume })
    registration?.update()
  },
  { flush: 'sync' },
)
onScopeDispose(() => registration?.release())
</script>

<template>
  <slot />
</template>
