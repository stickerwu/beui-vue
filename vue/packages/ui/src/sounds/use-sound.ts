import {
  computed,
  getCurrentInstance,
  getCurrentScope,
  hasInjectionContext,
  inject,
  onBeforeUnmount,
  onMounted,
  onScopeDispose,
  shallowRef,
  toValue,
  watch,
  type InjectionKey,
  type MaybeRefOrGetter,
  type Ref,
} from 'vue'
import { retainAudioContext } from '../core/audio-context'
import type { PlayOptions, Sound } from './engine'

/** What a `SoundProvider` hands to the sounds below it. */
export interface SoundSettingsContext {
  /** How many providers are nested around this one, counting it. The deepest provider decides. */
  depth: number
  enabled: Readonly<Ref<boolean>>
  volume: Readonly<Ref<number>>
}

/** Provided by `SoundProvider`; read through `useSoundSettings`. */
export const soundSettingsKey: InjectionKey<SoundSettingsContext> = Symbol('beui-sound-settings')

/** The settings of the nearest `SoundProvider`, as refs. */
export interface SoundSettings {
  /** False mutes every beUI sound under the provider. */
  enabled: Readonly<Ref<boolean>>
  /** 0 to 1, scales every beUI sound. */
  volume: Readonly<Ref<number>>
}

// What a component outside any provider sees: sounds on, at full volume.
const unprovided: SoundSettingsContext = { depth: 0, enabled: shallowRef(true), volume: shallowRef(1) }

/** The settings of the nearest `SoundProvider`; sounds on at full volume when there is none. */
export function useSoundSettings(): SoundSettings {
  return (hasInjectionContext() ? inject(soundSettingsKey, null) : null) ?? unprovided
}

export interface UseSoundOptions {
  /** False makes `play` do nothing, for a component's `sound` prop. Default: true. */
  enabled?: MaybeRefOrGetter<boolean | undefined>
  /** 0 to 1 for this sound, on top of the provider volume. Default: 1. */
  volume?: MaybeRefOrGetter<number | undefined>
}

/**
 * A stable `play()` for one sound. It does nothing while disabled or muted, and keeps the shared
 * audio context warm only while it can play. `sound`, `enabled` and `volume` can be plain values,
 * refs or getters; they are read on every play.
 */
export function useSound(sound: MaybeRefOrGetter<Sound>, options: UseSoundOptions = {}) {
  const settings = useSoundSettings()
  const level = () => toValue(options.volume) ?? 1
  const on = computed(
    () => (toValue(options.enabled) ?? true) && settings.enabled.value && settings.volume.value > 0 && level() > 0,
  )

  // Retained only while the sound can play, so a muted page never opens an audio context. Nothing
  // runs during SSR: `onMounted` is a client hook, and a bare scope only exists on the client.
  let release: (() => void) | undefined
  let stopWatching: (() => void) | undefined
  const start = () => {
    stopWatching = watch(
      on,
      (canPlay) => {
        release?.()
        release = canPlay ? retainAudioContext() : undefined
      },
      { immediate: true },
    )
  }
  const stop = () => {
    stopWatching?.()
    stopWatching = undefined
    release?.()
    release = undefined
  }
  if (getCurrentInstance()) {
    onMounted(start)
    onBeforeUnmount(stop)
  } else if (getCurrentScope() && typeof window !== 'undefined') {
    start()
    onScopeDispose(stop)
  }

  return (playOptions?: PlayOptions) => {
    if (!on.value) return
    toValue(sound).play({ ...playOptions, volume: (playOptions?.volume ?? 1) * level() })
  }
}
