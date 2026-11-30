<script lang="ts">
/** English defaults. Override per instance with `labels`. */
export const followButtonMessages = {
  follow: 'Follow',
  following: 'Following',
  unfollow: 'Unfollow',
  followName: 'Follow {name}',
}
export type FollowButtonMessages = typeof followButtonMessages
</script>

<script setup lang="ts">
/**
 * A follow toggle told in three beats: the label folds away and the pill closes into a circle with a
 * spinner, the spinner gives way to a check that draws itself, then the circle opens into an outlined
 * Following pill. On devices that hover, pointing at Following turns the check into an × for Unfollow.
 */
import { AnimatePresence, motion } from 'motion-v'
import { computed, onBeforeUnmount, shallowRef, watch } from 'vue'
import { easeOut, pressSpring, swapSpring } from '../core/motion'
import { useMountedMedia } from '../core/mounted-media'
import { useReducedMotion } from '../core/reduced-motion'
import { selectSound } from '../sounds/select'
import { useSound } from '../sounds/use-sound'
import { useOpenState } from '../primitives/state'
import { formatLabel } from './labels'
import TextMorph from './TextMorph.vue'

const props = withDefaults(defineProps<{
  /** Play a soft click on follow or unfollow. Default: false. */
  sound?: boolean
  /** Whether the user is following, for controlled use. */
  following?: boolean
  /** Whether it starts in the following state when uncontrolled. Default: false */
  defaultFollowing?: boolean
  /** Who is being followed, for the accessible name ("Follow {name}"). */
  name?: string
  /** Override any built-in string, e.g. for translation. */
  labels?: Partial<FollowButtonMessages>
}>(), { following: undefined, defaultFollowing: false })
const emit = defineEmits<{
  /** Called with the new state when the button is clicked. */
  'update:following': [following: boolean]
  /** The native click, before the toggle. Call `preventDefault()` to keep the state. */
  click: [event: MouseEvent]
}>()

type Phase = 'loading' | 'confirm'
type Face = Phase | 'follow' | 'following' | 'unfollow'

// The circle spins for a beat, as if the follow is being sent, then holds its check just long
// enough to read before opening into Following.
const LOADING_MS = 700
const CONFIRM_MS = 480
const EXIT = { duration: 0.12, ease: easeOut } as const
const DRAW = { duration: 0.26, ease: easeOut, delay: 0.04 } as const
// One turn per 0.8s, evenly: a spinner should never ease.
const SPIN = { duration: 0.8, ease: 'linear', repeat: Number.POSITIVE_INFINITY } as const
// Glyphs swap in and out of the same 16px slot the same way.
const SWAP_IN = { opacity: 0, scale: 0.6, filter: 'blur(3px)' }
const SWAP_SHOWN = { opacity: 1, scale: 1, filter: 'blur(0px)' }
const SWAP_OUT = { ...SWAP_IN, transition: EXIT }
// Every glyph is two strokes with the same commands (M, L), so any one morphs into any other:
// plus → check on follow, check → × on unfollow.
const GLYPHS = {
  plus: ['M12 5L12 19', 'M5 12L19 12'],
  check: ['M5 12.5L9.5 17', 'M9.5 17L19 7'],
  cross: ['M7 7L17 17', 'M17 7L7 17'],
} as const

const t = computed(() => ({ ...followButtonMessages, ...props.labels }))
const reduce = useReducedMotion()
const soundOptions = { enabled: () => props.sound === true }
const playSelect = useSound(selectSound, soundOptions)
const canHover = useMountedMedia('(hover: hover) and (pointer: fine)')
const { open: following, setOpen: setFollowing } = useOpenState(() => props.following, props.defaultFollowing, next => emit('update:following', next))
const hovered = shallowRef(false)
// A fresh follow reads Following until the pointer leaves, so the click that followed never shows
// Unfollow under the cursor.
const armed = shallowRef(true)
// The circle beats of a fresh follow; null once it reads Following.
const phase = shallowRef<Phase | null>(null)
let timers: ReturnType<typeof setTimeout>[] = []
const clearTimers = () => { for (const id of timers) clearTimeout(id); timers = [] }
onBeforeUnmount(clearTimers)

// Any follow plays the beats, whether it came from a click or from a parent setting `following`.
// The `pre` flush runs before the next render, so the circle starts with the new state, with no
// frame of Following.
watch(following, next => {
  clearTimers()
  phase.value = next && !reduce.value ? 'loading' : null
  if (phase.value !== 'loading') return
  // Loading gives way to the check, then the circle opens into Following.
  timers = [
    setTimeout(() => { if (phase.value === 'loading') phase.value = 'confirm' }, LOADING_MS),
    setTimeout(() => { phase.value = null }, LOADING_MS + CONFIRM_MS),
  ]
})

const face = computed<Face>(() => (following.value ? phase.value : null)
  ?? (following.value ? (canHover.value && hovered.value && armed.value ? 'unfollow' : 'following') : 'follow'))
const glyph = computed(() => face.value === 'follow' ? GLYPHS.plus : face.value === 'unfollow' ? GLYPHS.cross : GLYPHS.check)
const stroke = computed(() => reduce.value ? { duration: 0 } : swapSpring)
// Follow → Following keeps "Follow" and springs "ing" in. The label is padded with spaces rather
// than CSS padding, so the gap morphs with the letters and an empty label folds the pill into a
// true circle.
const label = computed(() => face.value === 'loading' || face.value === 'confirm' ? '' : ` ${t.value[face.value]} `)
const accessibleName = computed(() => props.name ? formatLabel(t.value.followName, { name: props.name }) : t.value.follow)
// Coming out of the spinner the check draws itself; otherwise the strokes morph between glyphs.
const pathInitial = (d: string) => face.value === 'confirm' && !reduce.value ? { d, pathLength: 0 } : false
const pathTransition = (index: number) => ({ d: stroke.value, pathLength: { ...DRAW, delay: DRAW.delay + index * 0.08 } })

function onClick(event: MouseEvent) {
  emit('click', event)
  if (event.defaultPrevented) return
  const next = !following.value
  playSelect({ pitch: next ? 1 : 0.8 })
  if (next) armed.value = false
  setFollowing(next)
}
function onPointerLeave() {
  hovered.value = false
  armed.value = true
}
</script>

<template>
  <motion.button
    type="button"
    class="be-follow-button"
    :data-face="face"
    :aria-pressed="following"
    :aria-busy="face === 'loading' || undefined"
    :aria-label="accessibleName"
    :while-press="reduce ? undefined : { scale: 0.95 }"
    :transition="pressSpring"
    @pointerenter="hovered = true"
    @pointerleave="onPointerLeave"
    @click="onClick"
  >
    <span aria-hidden="true" class="be-follow-button-icon">
      <AnimatePresence :initial="false">
        <motion.span v-if="face === 'loading'" key="spinner" class="be-follow-button-face" :initial="SWAP_IN" :animate="SWAP_SHOWN" :exit="SWAP_OUT" :transition="swapSpring">
          <motion.svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" :animate="{ rotate: 360 }" :transition="SPIN">
            <circle cx="12" cy="12" r="8" opacity="0.3" />
            <path d="M12 4a8 8 0 0 1 8 8" />
          </motion.svg>
        </motion.span>
        <motion.span v-else key="mark" class="be-follow-button-face" :initial="SWAP_IN" :animate="SWAP_SHOWN" :exit="SWAP_OUT" :transition="swapSpring">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <motion.path
              v-for="(d, index) in glyph"
              :key="index === 0 ? 'a' : 'b'"
              :initial="pathInitial(d)"
              :animate="{ d, pathLength: 1 }"
              :transition="pathTransition(index)"
            />
          </svg>
        </motion.span>
      </AnimatePresence>
    </span>
    <span aria-hidden="true"><TextMorph>{{ label }}</TextMorph></span>
  </motion.button>
</template>

<style scoped>
/* Constant 8px padding: with the label folded away, the pill is a circle around the 16px glyph. */
.be-follow-button { display: inline-flex; box-sizing: border-box; height: 2rem; align-items: center; padding: 0 .5rem; border: 1px solid var(--beui-primary); border-radius: 9999px; background: var(--beui-primary); color: var(--beui-primary-foreground); font: inherit; font-size: .875rem; font-weight: 500; line-height: 1.25rem; cursor: pointer; outline: none; transition: color .2s cubic-bezier(.4, 0, .2, 1), background-color .2s cubic-bezier(.4, 0, .2, 1), border-color .2s cubic-bezier(.4, 0, .2, 1); }
@media (hover: hover) { .be-follow-button:is([data-face=follow], [data-face=loading], [data-face=confirm]):hover { background: color-mix(in oklab, var(--beui-primary) 90%, transparent); } }
.be-follow-button[data-face=following] { border-color: var(--beui-border); background: transparent; color: var(--beui-foreground); }
.be-follow-button[data-face=unfollow] { border-color: color-mix(in oklab, var(--beui-destructive) 40%, transparent); background: color-mix(in oklab, var(--beui-destructive) 5%, transparent); color: var(--beui-destructive); }
.be-follow-button:focus-visible { box-shadow: 0 0 0 2px color-mix(in oklab, var(--beui-ring) 50%, transparent); }
.be-follow-button:disabled { pointer-events: none; opacity: .5; }
.be-follow-button-icon { position: relative; display: inline-flex; width: 1rem; height: 1rem; flex-shrink: 0; }
.be-follow-button-face { position: absolute; inset: 0; display: inline-flex; }
.be-follow-button-face svg { width: 1rem; height: 1rem; }
</style>
