// MCP-only guidance. Install slugs, docs URLs, dependencies and files come from the public registry.
export const categories = ['motion', 'blocks', 'agents', 'charts', 'casino', 'micro-interactions', 'sounds'] as const
export const categoryList = categories.join(', ')

export const starterSlugs = ['like-button', 'tap-sound', 'voice-note', 'wave-reveal'] as const
export const starterSlugList = starterSlugs.join(', ')

type Guidance = { keywords?: string; notes?: string; example?: string }

const entries: Partial<Record<string, Guidance>> = {
  'like-button': {
    keywords: 'heart favorite micro interaction',
    notes: 'Use count for other users’ likes and v-model:liked to synchronize your own like.',
    example: '<LikeButton :count="128" />',
  },
  'reaction-picker': {
    keywords: 'emoji reactions micro interaction',
    notes: 'Bind v-model to the selected reaction ID, or null for no reaction.',
    example: '<ReactionPicker :count="8" />',
  },
  confetti: {
    keywords: 'celebration particles micro interaction',
    notes: 'Call confetti() from an event handler. It returns a promise that resolves after the particles finish.',
    example: '<button type="button" @click="confetti()">Celebrate</button>',
  },
  'tap-sound': {
    keywords: 'audio feedback web audio sound effect',
    example: `<script setup lang="ts">
import { tapSound } from '@/components/beui/sounds/tap'
import { useSound } from '@/components/beui/sounds/use-sound'

const play = useSound(tapSound)
</script>

<template>
  <button type="button" @click="play()">Tap</button>
</template>`,
  },
  'sound-kit': {
    keywords: 'web audio sound effects audio feedback sound provider mute volume',
    notes: 'Wrap your controls in SoundProvider to share enabled and volume settings with all sounds played through useSound.',
    example: '<SoundProvider :volume="0.5"><slot /></SoundProvider>',
  },
  'voice-note': {
    keywords: 'recording recorder microphone waveform voice message',
    notes: 'The app owns the recorder. Start it on record-start, pass its input level (0–1) to level, and stop it on send or discard. maxDuration is in seconds and send reports elapsed milliseconds.',
    example: '<VoiceNote :level="inputLevel" :max-duration="60" @record-start="startRecorder" @discard="discardRecording" @send="sendRecording" />',
  },
  'context-meter': {
    keywords: 'context window token usage budget compaction llm',
    notes: 'The app counts the tokens: pass segments (key, label, tokens) in display order and limit, the window size in tokens. Pass a function as the on-compact prop, not an event listener, to show the Compact button, and set compacting while it runs. warnAt and dangerAt are shares of the limit from 0 to 1 (default 0.8 and 0.95).',
    example: '<ContextMeter :segments="segments" :limit="200000" :compacting="compacting" :on-compact="compact" />',
  },
  'wave-reveal': {
    keywords: 'ripple transition screen reveal distortion',
    notes: 'Put the first screen in the default slot and the second in #revealedContent. Flip revealed to play the wave in either direction. The type can be vertical, horizontal, or center.',
    example: `<WaveReveal :revealed="sent">
  <button type="button" @click="sent = true">Send invite</button>
  <template #revealedContent>
    <button type="button" @click="sent = false">Done</button>
  </template>
</WaveReveal>`,
  },
}

const categoryNotes: Partial<Record<string, string>> = {
  'micro-interactions': 'Use these small controls for feedback on actions such as likes, votes, bookmarks, reactions and sharing.',
  sounds: 'These sounds are synthesized with Web Audio. For individual recipes, call the named sound’s play() from a user gesture, or pass it to useSound for shared mute and volume settings.',
}

export function guidanceFor(slug: string): Guidance | undefined {
  return Object.hasOwn(entries, slug) ? entries[slug] : undefined
}

export function catalogNotes(category: string) {
  return Object.hasOwn(categoryNotes, category) ? categoryNotes[category] : undefined
}
