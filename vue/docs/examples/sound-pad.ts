// What every sound demo shares: a sound's real waveform, measured offline, and the state of a pad
// that plays a sound each time it is pressed. Mirrors components/previews/sounds/sound-pad.tsx.
import type { Sound } from 'beui-vue'
import { computed, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue'

/** How many slices of loudness the waveform draws. */
export const BARS = 32
const SAMPLE_RATE = 22050
const peaksCache = new WeakMap<Sound, number[]>()

/** Renders a sound offline and measures its loudness in `BARS` slices. */
export async function measurePeaks(sound: Sound) {
  const cached = peaksCache.get(sound)
  if (cached) return cached
  const length = Math.ceil(sound.duration * SAMPLE_RATE)
  const context = new OfflineAudioContext(1, length, SAMPLE_RATE)
  sound.render({ context, destination: context.destination, when: 0, volume: 1, pitch: 1 })
  const data = (await context.startRendering()).getChannelData(0)
  const size = Math.max(1, Math.floor(data.length / BARS))
  const peaks = Array.from({ length: BARS }, (_, bar) => {
    let peak = 0
    for (let i = bar * size; i < Math.min(data.length, (bar + 1) * size); i++) {
      peak = Math.max(peak, Math.abs(data[i]!))
    }
    return peak
  })
  const max = Math.max(...peaks) || 1
  const normalized = peaks.map(peak => peak / max)
  peaksCache.set(sound, normalized)
  return normalized
}

/** The loudness slices of a sound, null until it has been rendered (and always on the server). */
export function useSoundPeaks(sound: MaybeRefOrGetter<Sound>) {
  const peaks = shallowRef<number[] | null>(peaksCache.get(toValue(sound)) ?? null)
  watch(
    () => toValue(sound),
    (next, _previous, onCleanup) => {
      if (typeof OfflineAudioContext === 'undefined') return
      let live = true
      onCleanup(() => { live = false })
      measurePeaks(next)
        .then((measured) => { if (live) peaks.value = measured })
        .catch(() => undefined)
    },
    { immediate: true },
  )
  return peaks
}

/** Plays `sounds` in turn and tracks the pulse for one pad. */
export function useSoundPad(sounds: MaybeRefOrGetter<readonly Sound[]>) {
  const state = shallowRef({ index: 0, pulse: 0 })
  const play = () => {
    const list = toValue(sounds)
    list[state.value.index % list.length]!.play()
    state.value = { index: state.value.index + 1, pulse: state.value.pulse + 1 }
  }
  // The waveform shows the sound that just played.
  const sound = computed(() => {
    const list = toValue(sounds)
    const { index, pulse } = state.value
    return list[(index + list.length - (pulse > 0 ? 1 : 0)) % list.length]!
  })
  return { play, pulse: computed(() => state.value.pulse), sound }
}
