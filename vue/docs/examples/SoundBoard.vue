<script setup lang="ts">
// Every sound as a pad. With `shortcuts`, each pad also plays from its key (1 to 0, then Q to Y)
// while focus isn't in a text field. Mirrors components/previews/sounds/sound-board.tsx.
import { onMounted, shallowRef, watch } from 'vue'
import SoundPad from './SoundPad.vue'
import { SOUND_ITEMS, type SoundItem } from './sound-list'

const props = withDefaults(defineProps<{
  /** The sounds to list, in order. Default: every beUI sound (`SOUND_ITEMS`). */
  items?: SoundItem[]
  /** Plays each pad from its key while focus is outside text fields. Default: true. */
  shortcuts?: boolean
}>(), { items: () => SOUND_ITEMS, shortcuts: true })

defineSlots<{
  /** Replaces a pad's plain name, for example with a link to the sound's page. */
  name?(props: { item: SoundItem }): unknown
}>()

type PadState = { pulse: number; index: number }

const counts: Record<string, number> = {}
const pads = shallowRef<Record<string, PadState>>({})

function play(item: SoundItem) {
  const index = (counts[item.slug] ?? 0) % item.sounds.length
  item.sounds[index]!.play()
  counts[item.slug] = index + 1
  pads.value = { ...pads.value, [item.slug]: { pulse: (pads.value[item.slug]?.pulse ?? 0) + 1, index } }
}

function isTyping(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)
}

function onKeyDown(event: KeyboardEvent) {
  if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return
  if (isTyping(event.target)) return
  const item = props.items.find(entry => entry.key === event.key.toLowerCase())
  if (item) play(item)
}

onMounted(() => {
  watch(
    () => props.shortcuts,
    (enabled, _previous, onCleanup) => {
      if (!enabled) return
      window.addEventListener('keydown', onKeyDown)
      onCleanup(() => window.removeEventListener('keydown', onKeyDown))
    },
    { immediate: true },
  )
})
</script>

<template>
  <!-- Columns follow the board's own width, so it fits a page or a preview stage. -->
  <div class="sound-board">
    <div class="sound-board-grid">
      <SoundPad
        v-for="item in items"
        :key="item.slug"
        :name="item.name"
        :sound="item.sounds[pads[item.slug]?.index ?? 0]!"
        :pulse="pads[item.slug]?.pulse ?? 0"
        :key-hint="shortcuts ? item.key : undefined"
        @press="play(item)"
      >
        <template v-if="$slots.name" #name><slot name="name" :item="item" /></template>
      </SoundPad>
    </div>
  </div>
</template>

<style scoped>
.sound-board { container-type: inline-size; }
.sound-board-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .75rem; }
@container (min-width: 36rem) { .sound-board-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@container (min-width: 48rem) { .sound-board-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
</style>
