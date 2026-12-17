<script lang="ts">
/** English defaults. Override per instance with `labels`. */
export const backToTopMessages = {
  backToTop: 'Back to top',
}
export type BackToTopMessages = typeof backToTopMessages
</script>

<script setup lang="ts">
/**
 * A round back to top button with a progress ring that fills as the page (or a scroll container)
 * scrolls. It fades and rises in once scrolled past `threshold` and leaves below it. Pressing it
 * launches the arrow up and scrolls smoothly to the top. It is not fixed by default: place it with
 * `class` or `style` (for example `position: fixed; right: 1.5rem; bottom: 1.5rem`).
 */
import { animate, AnimatePresence, motion, useMotionValue } from 'motion-v'
import { computed, mergeProps, onBeforeUnmount, onMounted, shallowRef, useAttrs, useTemplateRef, watch } from 'vue'
import Tooltip from '../controls/tooltip/Tooltip.vue'
import { easeIn, easeOut, pressSpring } from '../core/motion'
import { useReducedMotion } from '../core/reduced-motion'
import PresenceGate from '../layout/PresenceGate.vue'
import { liftSound } from '../sounds/lift'
import { useSound } from '../sounds/use-sound'
import { elementOf, runClick, splitClick } from './count-shared'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
  /** Play a rising lift when pressed. Default: false. */
  sound?: boolean
  /** The scroll container to watch and scroll. Default: the window */
  target?: HTMLElement | null
  /** How far the content must scroll before the button shows, in px. Default: 300 */
  threshold?: number
  /** Override any built-in string, e.g. for translation. */
  labels?: Partial<BackToTopMessages>
}>(), { target: undefined, threshold: 300 })

// The button springs up this far into place as it appears, and sinks back on exit.
const RISE = 14
// The entrance lands with a small bounce; looser than the shared springs so the overshoot reads on a
// 14px rise. The exit mirrors it, faster, no bounce.
const POP_SPRING = { type: 'spring', stiffness: 420, damping: 15, mass: 0.7 } as const
const FADE = { duration: 0.18, ease: easeOut } as const
const EXIT = { duration: 0.15, ease: easeOut } as const
// Pressing launches the arrow up and out of the button, then a fresh one springs up from below into place.
const LAUNCH = { duration: 0.16, ease: easeIn } as const
const LAUNCH_HEIGHT = -22
const REFILL_FROM = 14
const REFILL = { type: 'spring', stiffness: 520, damping: 14, mass: 0.6 } as const
// Once the ring completes at the end of the page, the arrow hops once.
const HOP = { duration: 0.36, ease: easeOut, times: [0, 0.4, 1] }
const DONE_AT = 0.995
// How long the pointer rests before the label shows, in ms.
const TIP_DELAY = 120
// Ring geometry in a 40 by 40 view box: the stroke sits on the button's edge.
const RADIUS = 19

const attrs = useAttrs()
const t = computed(() => ({ ...backToTopMessages, ...props.labels }))
const label = computed(() => t.value.backToTop)
const reduce = useReducedMotion()
const play = useSound(liftSound, { enabled: () => props.sound === true })
const arrow = useTemplateRef<HTMLElement>('arrow')
const progress = useMotionValue(0)
const visible = shallowRef(false)
const done = shallowRef(false)
const button = shallowRef<HTMLElement | null>(null)
const tipOpen = shallowRef(false)
let alive = true
let launchId = 0
let tipTimer: ReturnType<typeof setTimeout> | undefined

// Reads where the page (or the container) is scrolled to; the ring follows the same fraction.
function read() {
  const element = props.target
  const y = element ? element.scrollTop : window.scrollY
  const max = element
    ? element.scrollHeight - element.clientHeight
    : document.documentElement.scrollHeight - window.innerHeight
  const fraction = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0
  progress.set(fraction)
  visible.value = y > props.threshold
  done.value = fraction >= DONE_AT
}

let detach: (() => void) | undefined
function attach() {
  detach?.()
  const source: HTMLElement | Window = props.target ?? window
  source.addEventListener('scroll', read, { passive: true })
  window.addEventListener('resize', read, { passive: true })
  detach = () => {
    source.removeEventListener('scroll', read)
    window.removeEventListener('resize', read)
  }
  // Pick up a position the page already had on mount (a reload mid page).
  read()
}
let mounted = false
onMounted(() => {
  mounted = true
  attach()
})
onBeforeUnmount(() => {
  alive = false
  mounted = false
  detach?.()
  clearTimeout(tipTimer)
})
watch(() => [props.target, props.threshold], () => { if (mounted) attach() })

// The ring has filled: the arrow turns primary and hops once.
watch(done, (now) => {
  if (!now || reduce.value || !arrow.value?.isConnected) return
  animate(arrow.value, { y: [0, -4, 0] }, HOP)
}, { flush: 'post' })

async function launch() {
  const element = arrow.value
  if (!element) return
  const run = ++launchId
  const current = () => alive && run === launchId
  await animate(element, { y: LAUNCH_HEIGHT, opacity: 0 }, LAUNCH)
  if (!current()) return
  await animate(element, { y: REFILL_FROM }, { duration: 0 })
  if (!current()) return
  void animate(element, { opacity: 1 }, FADE)
  await animate(element, { y: 0 }, REFILL)
}

function onClick(event: MouseEvent) {
  runClick(splitClick(attrs).onClick, event)
  if (event.defaultPrevented) return
  play()
  if (!reduce.value) void launch()
  const behavior: ScrollBehavior = reduce.value ? 'auto' : 'smooth'
  if (props.target) props.target.scrollTo({ top: 0, behavior })
  else window.scrollTo({ top: 0, behavior })
}

// The label shows on a resting pointer or keyboard focus, anchored to the button. It cannot wrap the
// button: the button leaves with a presence exit, which needs one element, and the tooltip renders more.
function setButton(node: unknown) {
  button.value = elementOf(node)
}
function showTip(delay: number) {
  clearTimeout(tipTimer)
  tipTimer = setTimeout(() => { tipOpen.value = true }, delay)
}
function hideTip() {
  clearTimeout(tipTimer)
  tipOpen.value = false
}
function onPointerenter(event: PointerEvent) {
  if (event.pointerType !== 'touch') showTip(TIP_DELAY)
}
function onFocus(event: FocusEvent) {
  if ((event.target as HTMLElement).matches(':focus-visible')) showTip(0)
}
watch(visible, (shown) => { if (!shown) hideTip() })
</script>

<template>
  <AnimatePresence :initial="false">
    <PresenceGate v-if="visible" key="back-to-top" v-slot="{ gate }">
      <motion.button
        :ref="setButton"
        type="button"
        class="be-back-to-top"
        v-bind="mergeProps(gate, splitClick(attrs).rest)"
        :aria-label="label"
        :initial="{ opacity: 0, y: reduce ? 0 : RISE }"
        :animate="{ opacity: 1, y: 0 }"
        :exit="{ opacity: 0, y: reduce ? 0 : RISE, transition: EXIT }"
        :while-press="reduce ? undefined : { scale: 0.92 }"
        :transition="{ y: POP_SPRING, opacity: FADE, scale: pressSpring }"
        @click="onClick"
        @pointerenter="onPointerenter"
        @pointerleave="hideTip"
        @pointerdown="hideTip"
        @focus="onFocus"
        @blur="hideTip"
      >
        <svg viewBox="0 0 40 40" fill="none" aria-hidden="true" class="be-back-to-top-ring">
          <circle cx="20" cy="20" :r="RADIUS" stroke-width="2" class="be-back-to-top-track" />
          <motion.circle cx="20" cy="20" :r="RADIUS" stroke-width="2" stroke-linecap="round" class="be-back-to-top-bar" :style="{ pathLength: progress }" />
        </svg>
        <!-- Clipped inside the ring, so the launched arrow leaves through the top of the button rather
             than flying over the page. -->
        <span class="be-back-to-top-clip">
          <span ref="arrow" class="be-back-to-top-arrow" :data-done="done || undefined">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="be-back-to-top-glyph">
              <path d="m5 12 7-7 7 7" />
              <path d="M12 19V5" />
            </svg>
          </span>
        </span>
      </motion.button>
    </PresenceGate>
  </AnimatePresence>
  <Tooltip v-model:open="tipOpen" side="left" :content="label" :anchor-ref="button" />
</template>

<style scoped>
.be-back-to-top { position: relative; display: inline-flex; box-sizing: border-box; width: 2.5rem; height: 2.5rem; flex-shrink: 0; align-items: center; justify-content: center; padding: 0; border: 0; border-radius: 9999px; background: var(--beui-background); color: var(--beui-muted-foreground); cursor: pointer; outline: none; transition: color .2s cubic-bezier(.4, 0, .2, 1); }
@media (hover: hover) { .be-back-to-top:hover { color: var(--beui-foreground); } }
.be-back-to-top:focus-visible { box-shadow: 0 0 0 2px var(--beui-background), 0 0 0 4px color-mix(in oklab, var(--beui-ring) 50%, transparent); }
.be-back-to-top:disabled { pointer-events: none; opacity: .5; }
.be-back-to-top-ring { position: absolute; inset: 0; width: 100%; height: 100%; transform: rotate(-90deg); }
.be-back-to-top-track { stroke: var(--beui-border); }
.be-back-to-top-bar { stroke: var(--beui-primary); }
.be-back-to-top-clip { position: absolute; inset: 3px; display: flex; align-items: center; justify-content: center; overflow: hidden; border-radius: 9999px; }
.be-back-to-top-arrow { position: relative; display: inline-flex; transition: color .2s cubic-bezier(.4, 0, .2, 1); }
.be-back-to-top-arrow[data-done] { color: var(--beui-primary); }
.be-back-to-top-glyph { width: 1rem; height: 1rem; }
</style>
