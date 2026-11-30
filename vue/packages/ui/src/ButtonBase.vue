<script setup lang="ts">
import { motion } from 'motion-v'
import { useReducedMotion } from './core/reduced-motion'
import { shallowRef } from 'vue'
import { easeOut, pressSpring } from './core/motion'
import { pressSound } from './sounds/press'
import { useSound } from './sounds/use-sound'

const { variant = 'primary', size = 'md', pressScale = 0.97, ripple = false, sound = false, disabled = false, type = 'button', href } = defineProps<{
  variant?: 'primary' | 'secondary' | 'ghost' | 'outline'
  size?: 'sm' | 'md' | 'lg' | 'icon'
  /** Scale while pressed. Subtle by default, so the press reads as feedback, not a squash. Default: 0.97 */
  pressScale?: number
  /** Kept for compatibility. Hover now only changes colour, so this has no effect. */
  hover?: boolean
  ripple?: boolean
  /** Play a soft press sound. Off by default; a `SoundProvider` can mute it app-wide. */
  sound?: boolean
  disabled?: boolean
  type?: 'button' | 'submit' | 'reset'
  href?: string
}>()
const emit = defineEmits<{ click: [event: MouseEvent] }>()
const reduce = useReducedMotion()
const play = useSound(pressSound, { enabled: () => sound })
// Hover changes colour only: a hover scale blurs the label, and buttons are hovered far too often for movement to earn its place.
const ripples = shallowRef<{ id: number; size: number; left: number; top: number }[]>([])
let seed = 0
let tapPending = false

function press(event: PointerEvent) {
  if (disabled || event.button !== 0) return
  if (event.isPrimary && event.pointerType) {
    tapPending = event.pointerType !== 'mouse'
    if (!tapPending) play()
  }
  if (!ripple || reduce.value) return
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const size = Math.max(rect.width, rect.height) * 2
  ripples.value = [...ripples.value, { id: ++seed, size, left: event.clientX - rect.left - size / 2, top: event.clientY - rect.top - size / 2 }]
}

function activate(event: MouseEvent) {
  // Touch and pen wait for a completed tap. Keyboard clicks have zero detail.
  const shouldPlay = tapPending || event.detail === 0
  tapPending = false
  if (disabled) { event.preventDefault(); return }
  if (shouldPlay) play()
  emit('click', event)
}
</script>

<template>
  <component :is="href !== undefined ? motion.a : motion.button" class="be-button" :data-variant="variant" :data-size="size"
    :type="href === undefined ? type : undefined" :href="disabled ? undefined : href" :disabled="href === undefined ? disabled : undefined"
    :role="href !== undefined && disabled ? 'link' : undefined" :aria-disabled="href !== undefined && disabled || undefined"
    :while-press="!reduce && !disabled ? { scale: pressScale } : undefined"
    :transition="pressSpring" @pointerdown="press" @pointercancel="tapPending = false" @click="activate">
    <span v-if="ripple" class="be-ripple-mask" aria-hidden="true">
      <motion.span v-for="drop in ripples" :key="drop.id" class="be-ripple"
        :style="{ left: `${drop.left}px`, top: `${drop.top}px`, width: `${drop.size}px`, height: `${drop.size}px` }"
        :initial="{ scale: 0.05, opacity: 0.3 }" :animate="{ scale: 1, opacity: 0 }" :transition="{ duration: 0.8, ease: easeOut }"
        @animation-complete="ripples = ripples.filter(item => item.id !== drop.id)" />
    </span>
    <slot />
  </component>
</template>

<style scoped>
.be-button { position: relative; box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; flex: none; height: 2.5rem; gap: .5rem; padding: 0 1.25rem; border: 0 solid var(--beui-border); border-radius: 999px; font: inherit; font-size: .875rem; font-weight: 500; line-height: 1.25rem; text-decoration: none; user-select: none; cursor: pointer; transition: color .15s cubic-bezier(.4, 0, .2, 1), background-color .15s cubic-bezier(.4, 0, .2, 1), border-color .15s cubic-bezier(.4, 0, .2, 1); }
.be-button[data-variant=primary] { background: var(--beui-primary); color: var(--beui-primary-foreground); }
.be-button[data-variant=secondary] { background: var(--beui-card); color: var(--beui-foreground); border-width: 1px; }
.be-button[data-variant=outline] { background: transparent; color: var(--beui-foreground); border-width: 1px; }
.be-button[data-variant=ghost] { background: transparent; color: var(--beui-muted-foreground); }
.be-button[data-size=sm] { height: 2rem; padding: 0 .75rem; font-size: .75rem; line-height: 1rem; gap: .375rem; }
.be-button[data-size=lg] { height: 3rem; padding: 0 1.5rem; font-size: 1rem; line-height: 1.5rem; }
.be-button[data-size=icon] { height: 2rem; width: 2rem; padding: 0; border-radius: 999px; }
.be-button:disabled, .be-button[aria-disabled=true] { opacity: .5; cursor: default; pointer-events: none; }
.be-ripple-mask { position: absolute; inset: 0; pointer-events: none; overflow: hidden; border-radius: inherit; }
.be-ripple { position: absolute; border-radius: 50%; background: currentColor; }
@media (hover: hover) { .be-button[data-variant=primary]:hover { background: color-mix(in oklab, var(--beui-primary) 90%, transparent); } .be-button:is([data-variant=ghost], [data-variant=outline]):hover { color: var(--beui-foreground); background: color-mix(in oklab, var(--beui-muted) 60%, transparent); } }
</style>
