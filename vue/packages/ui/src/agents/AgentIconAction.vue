<script setup lang="ts">
/** A round icon button with a tooltip, used for the copy, retry and rating actions of the agent cards. */
import { motion } from 'motion-v'
import { useReducedMotion } from '../core/reduced-motion'
import { pressSpring } from '../core/motion'
import Tooltip from '../controls/tooltip/Tooltip.vue'

// `active` defaults to undefined, not Vue's boolean `false`, so only a toggle (the rating buttons)
// exposes `aria-pressed`; copy and retry are plain actions.
withDefaults(defineProps<{ label: string, active?: boolean }>(), { active: undefined })
const emit = defineEmits<{ click: [] }>()
defineSlots<{ default?(): unknown }>()
const reduce = useReducedMotion()
</script>

<template>
  <Tooltip :content="label" side="top">
    <motion.button type="button" class="ia-action" :data-active="active || undefined" :aria-pressed="active === undefined ? undefined : active" :aria-label="label" :while-press="reduce ? undefined : { scale: 0.95 }" :transition="pressSpring" @click="emit('click')"><slot /></motion.button>
  </Tooltip>
</template>

<style scoped>
/* A foreground tint, not --beui-muted: muted is the bubble colour, so a muted hover would vanish inside a soft bubble. */
.ia-action { display: grid; width: 1.75rem; height: 1.75rem; place-items: center; padding: 0; border: 0; border-radius: 9999px; background: none; color: var(--beui-muted-foreground); cursor: pointer; outline: none; transition: color .15s, background-color .15s; }
.ia-action:hover, .ia-action[data-active] { background: color-mix(in oklab, var(--beui-foreground) 6%, transparent); color: var(--beui-foreground); }
.ia-action:focus-visible { box-shadow: 0 0 0 2px var(--beui-ring); }
</style>
