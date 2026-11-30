<script lang="ts">
export const reactionPickerMessages = {
  react: 'Add reaction',
  reacted: 'Reacted with {reaction}',
  reactions: 'Reactions',
  like: 'Like',
  love: 'Love',
  haha: 'Haha',
  fire: 'Fire',
  party: 'Party',
}
export type ReactionPickerMessages = typeof reactionPickerMessages
</script>

<script setup lang="ts">
import {
  AnimatePresence, animate, motion, useMotionTemplate, useMotionValue, useSpring, useTransform, useVelocity,
} from 'motion-v'
import { computed, h, nextTick, shallowRef, useTemplateRef, watch, type Component } from 'vue'
import { formatMessage } from '../blocks/messages'
import { useDismiss } from '../core/dismiss'
import { easeIn, easeInOut, easeOut, panelSpring, pressSpring } from '../core/motion'
import { useMountedMedia } from '../core/mounted-media'
import { useReducedMotion } from '../core/reduced-motion'
import { openSound } from '../sounds/open'
import { closeSound } from '../sounds/close'
import { selectSound } from '../sounds/select'
import { useSound } from '../sounds/use-sound'
import PresenceGate from '../layout/PresenceGate.vue'
import DigitSwap from '../numeric/DigitSwap.vue'
import CountIcon from './CountIcon.vue'
import type { CountIconName } from './count-icons'
import { elementOf, useControlled } from './count-shared'
import ReactionGlyph from './ReactionGlyph.vue'
import type { Reaction } from './reaction-types'

/**
 * A reaction button. Pressing it grows a tray out of the button with each reaction rising in turn;
 * hovering one lifts it and shows its name. The one you pick arcs down onto the button, which catches
 * it with a pop and a burst in the reaction's colour as the count rolls. Picking it again takes it back.
 */
const props = withDefaults(defineProps<{
  /** Play open, close and reaction selection sounds. Default: false. */
  sound?: boolean
  /** The choices, in order. Defaults to like, love, haha, fire and party. */
  reactions?: Reaction[]
  /** The viewer's reaction id, or null for none. */
  modelValue?: string | null
  /** The initial reaction id when uncontrolled. Default: null */
  defaultValue?: string | null
  /** Reactions from everyone else. The viewer's own is added on top. Default: 0 */
  count?: number
  /** Override any built-in string, e.g. for translation. */
  labels?: Partial<ReactionPickerMessages>
}>(), { reactions: undefined, modelValue: undefined, defaultValue: null, count: 0 })
const emit = defineEmits<{
  /** Called with the picked reaction id, or null when the same one is picked again. */
  'update:modelValue': [value: string | null]
}>()

const t = computed(() => ({ ...reactionPickerMessages, ...props.labels }))
const reduce = useReducedMotion()
const soundOptions = { enabled: () => props.sound === true }
const playOpen = useSound(openSound, soundOptions)
const playClose = useSound(closeSound, soundOptions)
const playPick = useSound(selectSound, soundOptions)
const canHover = useMountedMedia('(hover: hover) and (pointer: fine)')
const { value, set } = useControlled<string | null>(() => props.modelValue, props.defaultValue)
const open = shallowRef(false)
const active = shallowRef<string | null>(null)

// Each reaction rises into the tray a beat after the one before it.
const STAGGER = 0.035
const RISE = 12
// Looser than the swap spring on purpose: each icon lands with a small settle.
const SPRING_RISE = { type: 'spring', stiffness: 520, damping: 22, mass: 0.6 } as const
// The hovered reaction lifts and grows quickly, and settles back as quickly.
const SPRING_HOVER = { type: 'spring', stiffness: 600, damping: 26, mass: 0.5 } as const
const OUT = { duration: 0.14, ease: easeOut } as const
// The flight: across evenly, up slowing into the peak and down speeding out of it, so it traces one
// smooth arc instead of stalling at the top.
const FLIGHT_SECONDS = 0.46
const LIFT_SCALE = 1.25
// It lands a touch large and the button's icon settles from there.
const LAND_SCALE = 1.15
// The tray morphs out of the button: a pill clip that springs open from a circle the tray's height
// over the icon. Near critical, so it never snaps past open.
const SPRING_REVEAL = { type: 'spring', stiffness: 340, damping: 32, mass: 0.8 } as const
const TRAY_HEIGHT = 46
// The hover blob glides between reactions, stretching with its speed.
const SPRING_BLOB = { stiffness: 520, damping: 34, mass: 0.6 }
// One reaction slot: a 36px button plus the 2px gap.
const SLOT = 38
// The catch: the icon lands squashed and wobbles back to shape.
const SPRING_JELLY = { type: 'spring', stiffness: 620, damping: 14, mass: 0.6 } as const
const SQUASH = { scaleX: 1.3, scaleY: 0.78 } as const
// Sparks from the button when it catches a reaction, alternating near and far.
const SPARKS = Array.from({ length: 8 }, (_, index) => {
  const angle = (index / 8) * Math.PI * 2
  const far = index % 2 === 0
  return { id: index, x: Math.cos(angle) * (far ? 18 : 13), y: Math.sin(angle) * (far ? 18 : 13), far }
})
const flightTransition = {
  x: { duration: FLIGHT_SECONDS, ease: easeInOut },
  y: { duration: FLIGHT_SECONDS, ease: [easeOut, easeIn], times: [0, 0.4, 1] },
  scale: { duration: FLIGHT_SECONDS, ease: [easeOut, easeIn], times: [0, 0.4, 1] },
  rotate: { duration: FLIGHT_SECONDS, ease: [easeOut, easeInOut], times: [0, 0.4, 1] },
}

type Point = { x: number, y: number }
/** A reaction in the air, and what the button showed before it was picked. */
type Flight = { id: number, reaction: Reaction, previous: Reaction | null, from: Point, to: Point, scale: number }

// The default tray draws lucide icons; each tone keeps its text one shade darker in light and lighter
// in dark (see the styles below).
const iconOf = (name: CountIconName): Component => () => h(CountIcon, { name, size: 20 })
const ICONS = { like: iconOf('ThumbsUp'), love: iconOf('Heart'), haha: iconOf('Laugh'), fire: iconOf('Flame'), party: iconOf('PartyPopper') }
const TONES = {
  like: 'oklch(68.5% 0.169 237.323)',
  love: 'oklch(64.5% 0.246 16.439)',
  haha: 'oklch(76.9% 0.188 70.08)',
  fire: 'oklch(70.5% 0.213 47.604)',
  party: 'oklch(69.6% 0.17 162.48)',
} as const
const defaults = computed<Reaction[]>(() => (Object.keys(ICONS) as (keyof typeof ICONS)[]).map(id => ({
  id, label: t.value[id], icon: ICONS[id], color: TONES[id], tint: TONES[id], tintText: `var(--be-rp-${id}-text)`,
})))
const reactions = computed(() => props.reactions ?? defaults.value)
const chosen = computed(() => reactions.value.find(reaction => reaction.id === value.value) ?? null)
const flight = shallowRef<Flight | null>(null)
// Counts catches, so each landing replays the pop and the sparks.
const catches = shallowRef(0)
// While a reaction is in the air, the button still shows what it had, so nothing changes on it until the catch.
const shown = computed(() => (flight.value ? flight.value.previous : chosen.value))
const total = computed(() => props.count + (value.value ? 1 : 0))
const startIndex = computed(() => Math.max(0, reactions.value.findIndex(reaction => reaction.id === value.value)))
const activeIndex = computed(() => reactions.value.findIndex(reaction => reaction.id === active.value))
const triggerStyle = computed(() => {
  const picked = shown.value
  return picked?.tint ? { '--rp-tint': picked.tint, '--rp-text': picked.tintText ?? picked.tint } : undefined
})
const triggerLabel = computed(() => (chosen.value ? formatMessage(t.value.reacted, { reaction: chosen.value.label }) : t.value.react))
const faceKey = computed(() => `${shown.value?.id ?? 'none'}-${shown.value ? catches.value : 0}`)
const root = useTemplateRef<HTMLElement>('root')
const icon = useTemplateRef<HTMLElement>('icon')
let trigger: HTMLElement | null = null
const optionButtons: (HTMLElement | null)[] = []
const optionIcons: (HTMLElement | null)[] = []
function setTrigger(node: unknown) { if (node) trigger = elementOf(node) }
function setOption(index: number, node: unknown) { optionButtons[index] = elementOf(node) }
function setOptionIcon(index: number, node: unknown) { optionIcons[index] = elementOf(node) }

// The tray's reveal: 1 is a circle over the icon, 0 is fully open. It springs open on open and morphs
// back into the circle as the tray leaves, so it is already closed when the next tray mounts and
// never flashes open for a frame.
const reveal = useMotionValue(reduce.value ? 0 : 1)
const trayClip = useMotionTemplate`inset(0 calc((100% - ${TRAY_HEIGHT}px) * ${reveal}) 0 0 round 999px)`
watch([open, reduce], ([isOpen, reduced], _, onCleanup) => {
  if (reduced) {
    reveal.jump(0)
    return
  }
  const controls = isOpen ? animate(reveal, 0, SPRING_REVEAL) : animate(reveal, 1, OUT)
  onCleanup(() => controls.stop())
}, { flush: 'post' })

// The hover blob: springs between slots and stretches with its speed.
const blobX = useSpring(0, SPRING_BLOB)
const blobSpeed = useVelocity(blobX)
const blobScaleX = useTransform(blobSpeed, (speed: number) => 1 + Math.min(Math.abs(speed) / 2200, 0.45))
const blobScaleY = useTransform(blobScaleX, (stretch: number) => 1 - (stretch - 1) * 0.35)
// Move the blob with the hover: it appears in place, then glides.
function hover(id: string) {
  const index = reactions.value.findIndex(reaction => reaction.id === id)
  if (active.value === null || reduce.value) blobX.jump(index * SLOT)
  else blobX.set(index * SLOT)
  active.value = id
}

// Close and hand focus back to the button when it was inside the tray.
function close(quiet = false) {
  if (!open.value) return
  if (!quiet) playClose()
  if (root.value?.contains(document.activeElement)) trigger?.focus()
  open.value = false
  active.value = null
}
// Closing without a pick.
useDismiss(open, () => close(), root)

// Opening by keyboard moves focus to the current reaction, or the first.
let focusOnOpen = false
watch(open, async (isOpen) => {
  if (!isOpen || !focusOnOpen) return
  focusOnOpen = false
  await nextTick()
  optionButtons[startIndex.value]?.focus()
}, { flush: 'post' })

/** The centre of an element, relative to an origin rect. */
function centre(element: Element | null | undefined, origin: DOMRect): Point | null {
  if (!element) return null
  const rect = element.getBoundingClientRect()
  return { x: rect.left + rect.width / 2 - origin.left, y: rect.top + rect.height / 2 - origin.top }
}

function pick(reaction: Reaction, index: number) {
  const next = reaction.id === value.value ? null : reaction.id
  // Measure both ends now, from the event, while the tray is still open: the icon itself, so a lifted
  // one leaves from where it is drawn.
  const origin = root.value?.getBoundingClientRect()
  const source = optionIcons[index]
  const from = origin && centre(source, origin)
  const to = origin && centre(icon.value, origin)
  if (next && from && to && !reduce.value) {
    const scale = active.value === reaction.id ? LIFT_SCALE : 1
    flight.value = { id: Date.now(), reaction, previous: chosen.value, from, to, scale }
    // The flying copy takes over from here; hide the original so it does not shrink away inside the
    // closing tray beside it.
    if (source) source.style.visibility = 'hidden'
  } else if (next) catches.value += 1
  playPick({ pitch: next ? 1.1 : 0.85 })
  set(next)
  emit('update:modelValue', next)
  close(true)
}
function landed() {
  flight.value = null
  catches.value += 1
}

function openTray() {
  playOpen()
  open.value = true
}
function onTriggerClick() {
  if (open.value) return close()
  openTray()
}
function onTriggerKeyDown(event: KeyboardEvent) {
  if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowUp') focusOnOpen = true
  if (event.key === 'ArrowUp' && !open.value) {
    event.preventDefault()
    openTray()
  }
}
function onTrayKeyDown(event: KeyboardEvent) {
  const index = optionButtons.indexOf(document.activeElement as HTMLElement)
  const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
  if (!step || index === -1) return
  event.preventDefault()
  optionButtons[(index + step + reactions.value.length) % reactions.value.length]?.focus()
}

// Motion that depends on reduced motion.
const trayIn = computed(() => (reduce.value ? { opacity: 0 } : { opacity: 0, scale: 0.85, y: 8 }))
const trayOut = computed(() => (reduce.value ? { opacity: 0, transition: OUT } : { opacity: 0, scale: 0.85, y: 6, transition: OUT }))
const trayTransition = { ...panelSpring, opacity: { duration: 0.12, ease: easeOut } }
// A caught reaction takes over from the flying copy at its size and settles; the smiley comes back from above.
const faceIn = computed(() => {
  if (reduce.value) return { opacity: 0 }
  if (shown.value) return { opacity: 1, scaleX: LAND_SCALE * SQUASH.scaleX, scaleY: LAND_SCALE * SQUASH.scaleY, y: 0 }
  return { opacity: 0, scaleX: 0.5, scaleY: 0.5, y: -6 }
})
const faceOut = computed(() => (reduce.value ? { opacity: 0, transition: OUT } : { opacity: 0, y: 6, scaleX: 0.8, scaleY: 0.8, transition: OUT }))
// A caught reaction wobbles back from the squash; the smiley just settles.
const faceTransition = computed(() => (shown.value ? SPRING_JELLY : pressSpring))
const chipHidden = { opacity: 0, y: 4 }
const chipOut = { opacity: 0, y: 4, transition: OUT }
function optionTransition(index: number) {
  const delay = reduce.value ? 0 : index * STAGGER
  return { opacity: { duration: 0.12, ease: easeOut, delay }, y: { ...SPRING_RISE, delay } }
}
function lifted(id: string) { return active.value === id && !reduce.value }
function leaning(index: number) { return !reduce.value && activeIndex.value !== -1 && Math.abs(index - activeIndex.value) === 1 }
function iconMotion(id: string, index: number) {
  const up = lifted(id)
  const near = leaning(index)
  return { y: up ? -6 : near ? -2 : 0, scale: up ? LIFT_SCALE : near ? 1.08 : 1 }
}
</script>

<template>
  <div ref="root" class="be-reaction">
    <motion.button
      :ref="setTrigger" type="button" aria-haspopup="true" :aria-expanded="open" :aria-label="triggerLabel" class="be-reaction-trigger"
      :class="{ 'is-tinted': shown?.tint }" :style="triggerStyle" :while-press="reduce ? undefined : { scale: 0.94 }"
      :transition="pressSpring" @click="onTriggerClick" @keydown="onTriggerKeyDown"
    >
      <span ref="icon" aria-hidden="true" class="be-reaction-icon">
        <!-- The catch: sparks in the reaction's colour from where it lands. -->
        <span v-if="catches > 0 && !reduce && chosen" :key="catches" class="be-reaction-catch" :style="{ color: chosen.color }">
          <motion.span
            v-for="spark in SPARKS" :key="spark.id" class="be-reaction-spark" :class="spark.far ? 'is-far' : 'is-near'"
            :style="{ translate: '-50% -50%' }" :initial="{ opacity: 0, x: 0, y: 0 }"
            :animate="{ opacity: [0, 1, 0], x: spark.x, y: spark.y }" :transition="{ duration: 0.5, ease: easeOut, delay: spark.far ? 0 : 0.04 }"
          />
        </span>
        <AnimatePresence :initial="false" mode="popLayout">
          <motion.span
            :key="faceKey" class="be-reaction-face" :initial="faceIn" :animate="{ opacity: 1, scaleX: 1, scaleY: 1, y: 0 }"
            :exit="faceOut" :transition="faceTransition"
          >
            <ReactionGlyph v-if="shown" :reaction="shown" />
            <CountIcon v-else name="SmilePlus" :size="20" />
          </motion.span>
        </AnimatePresence>
      </span>
      <DigitSwap v-if="total > 0" :value="total" :direction="value ? 'up' : 'down'" />
    </motion.button>

    <AnimatePresence>
      <PresenceGate v-if="open" key="tray" v-slot="{ gate }">
        <!-- Rises out of the button's icon and sinks back into it: 20px in (padding plus half the icon),
             26px below the tray (gap plus half the button). -->
        <motion.div
          role="group" :aria-label="t.reactions" class="be-reaction-tray" :inert="gate.inert"
          :style="{ transformOrigin: '20px calc(100% + 26px)', clipPath: trayClip, ...gate.style }"
          :initial="trayIn" :animate="{ opacity: 1, scale: 1, y: 0 }" :exit="trayOut" :transition="trayTransition"
          @keydown="onTrayKeyDown" @pointerleave="active = null"
        >
          <!-- The hover blob, gliding under whichever reaction is lifted. -->
          <motion.span
            aria-hidden="true" class="be-reaction-blob" :style="{ x: blobX, scaleX: blobScaleX, scaleY: blobScaleY }" :initial="false"
            :animate="{ opacity: active ? 1 : 0 }" :transition="{ duration: 0.14, ease: easeOut }"
          />
          <motion.button
            v-for="(reaction, index) in reactions" :key="reaction.id" :ref="(node: unknown) => setOption(index, node)" type="button"
            :aria-label="reaction.label" :aria-pressed="reaction.id === value" :tabindex="index === startIndex ? 0 : -1"
            class="be-reaction-option" :class="{ 'is-picked': reaction.id === value }" :style="{ color: reaction.color }"
            :initial="{ opacity: 0, y: reduce ? 0 : RISE }" :animate="{ opacity: 1, y: 0 }" :transition="optionTransition(index)"
            @click="pick(reaction, index)" @pointerenter="canHover && hover(reaction.id)" @focus="hover(reaction.id)"
            @blur="active = active === reaction.id ? null : active"
          >
            <!-- Only the icon lifts and grows, so the name chip stays crisp. -->
            <motion.span
              :ref="(node: unknown) => setOptionIcon(index, node)" class="be-reaction-glyph" :initial="false"
              :animate="iconMotion(reaction.id, index)" :transition="SPRING_HOVER"
            >
              <ReactionGlyph :reaction="reaction" />
            </motion.span>
            <!-- The name rides above the lifted reaction. -->
            <AnimatePresence>
              <motion.span
                v-if="lifted(reaction.id)" aria-hidden="true" class="be-reaction-chip" :style="{ translate: '-50% 0' }"
                :initial="chipHidden" :animate="{ opacity: 1, y: 0 }" :exit="chipOut" :transition="SPRING_HOVER"
              >{{ reaction.label }}</motion.span>
            </AnimatePresence>
          </motion.button>
        </motion.div>
      </PresenceGate>
    </AnimatePresence>

    <!-- The picked reaction in the air: across on one curve, up then down on another. -->
    <motion.span
      v-if="flight" :key="flight.id" aria-hidden="true" class="be-reaction-flight" :style="{ translate: '-50% -50%', color: flight.reaction.color }"
      :initial="{ x: flight.from.x, y: flight.from.y, scale: flight.scale }"
      :animate="{
        x: flight.to.x,
        y: [flight.from.y, Math.min(flight.from.y, flight.to.y) - 18, flight.to.y],
        scale: [flight.scale, 1.4, LAND_SCALE],
        rotate: [0, -12, 0],
      }"
      :transition="flightTransition" @animation-complete="landed"
    >
      <ReactionGlyph :reaction="flight.reaction" />
    </motion.span>
  </div>
</template>

<style scoped>
.be-reaction {
  --be-rp-like-text: oklch(58.8% 0.158 241.966);
  --be-rp-love-text: oklch(58.6% 0.253 17.585);
  --be-rp-haha-text: oklch(66.6% 0.179 58.318);
  --be-rp-fire-text: oklch(64.6% 0.222 41.116);
  --be-rp-party-text: oklch(59.6% 0.145 163.225);
  position: relative; display: inline-flex;
}
:global(.dark .be-reaction) {
  --be-rp-like-text: oklch(74.6% 0.16 232.661);
  --be-rp-love-text: oklch(71.2% 0.194 13.428);
  --be-rp-haha-text: oklch(82.8% 0.189 84.429);
  --be-rp-fire-text: oklch(75% 0.183 55.934);
  --be-rp-party-text: oklch(76.5% 0.177 163.223);
}
.be-reaction-trigger {
  position: relative; display: inline-flex; box-sizing: border-box; height: 2.25rem; align-items: center; gap: 0.375rem;
  border: 1px solid var(--beui-border); border-radius: 9999px; padding: 0 0.875rem 0 0.625rem; background: transparent; color: var(--beui-muted-foreground);
  font: inherit; font-size: 0.875rem; line-height: 1.25rem; font-weight: 500; font-variant-numeric: tabular-nums; outline: none;
  transition: color 0.2s cubic-bezier(0.4, 0, 0.2, 1), background-color 0.2s cubic-bezier(0.4, 0, 0.2, 1), border-color 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}
@media (hover: hover) {
  .be-reaction-trigger:not(.is-tinted):hover { background: color-mix(in oklab, var(--beui-muted) 60%, transparent); color: var(--beui-foreground); }
}
.be-reaction-trigger.is-tinted {
  border-color: color-mix(in oklab, var(--rp-tint) 30%, transparent); background: color-mix(in oklab, var(--rp-tint) 10%, transparent); color: var(--rp-text);
}
.be-reaction-trigger:focus-visible { box-shadow: 0 0 0 2px color-mix(in oklab, var(--beui-ring) 50%, transparent); }
.be-reaction-icon { position: relative; display: inline-flex; width: 1.25rem; height: 1.25rem; align-items: center; justify-content: center; }
.be-reaction-face { display: inline-flex; }
.be-reaction-catch { pointer-events: none; position: absolute; inset: 0; }
.be-reaction-spark { position: absolute; top: 50%; left: 50%; border-radius: 9999px; background: currentColor; }
.be-reaction-spark.is-far { width: 0.25rem; height: 0.25rem; }
.be-reaction-spark.is-near { width: 3px; height: 3px; }
.be-reaction-tray {
  position: absolute; bottom: 100%; left: 0; z-index: 20; margin-bottom: 0.5rem; display: flex; box-sizing: border-box; align-items: center; gap: 0.125rem;
  border: 1px solid var(--beui-border); border-radius: 9999px; background: var(--beui-background); padding: 0.25rem;
}
.be-reaction-blob { pointer-events: none; position: absolute; top: 0.25rem; left: 0.25rem; width: 2.25rem; height: 2.25rem; border-radius: 9999px; background: var(--beui-muted); }
.be-reaction-option {
  position: relative; display: inline-flex; box-sizing: border-box; width: 2.25rem; height: 2.25rem; align-items: center; justify-content: center;
  border: 0; border-radius: 9999px; padding: 0; background: transparent; font: inherit; outline: none;
  transition: color 0.15s cubic-bezier(0.4, 0, 0.2, 1), background-color 0.15s cubic-bezier(0.4, 0, 0.2, 1);
}
.be-reaction-option.is-picked { background: var(--beui-muted); }
.be-reaction-option:focus-visible { box-shadow: 0 0 0 2px color-mix(in oklab, var(--beui-ring) 50%, transparent); }
.be-reaction-glyph { display: inline-flex; }
.be-reaction-chip {
  pointer-events: none; position: absolute; bottom: 100%; left: 50%; margin-bottom: 0.625rem; box-sizing: border-box; border: 1px solid var(--beui-border);
  border-radius: 9999px; background: var(--beui-background); padding: 0.125rem 0.5rem; color: var(--beui-foreground);
  font-size: 11px; line-height: 1.5; font-weight: 500; white-space: nowrap;
}
.be-reaction-flight { pointer-events: none; position: absolute; top: 0; left: 0; z-index: 30; display: inline-flex; }
</style>
