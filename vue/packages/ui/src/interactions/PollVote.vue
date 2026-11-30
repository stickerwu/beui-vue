<script lang="ts">
export const pollVoteMessages = {
  poll: 'Poll',
  percent: '{label}, {percent}%',
  voted: 'You voted for {label}',
  votes: '{count} votes',
}
export type PollVoteMessages = typeof pollVoteMessages

export type PollOption = {
  /** Unique key for the choice, passed to `update:modelValue` on a vote. */
  id: string
  /** Text shown on the choice's row. */
  label: string
  /** Votes before the viewer's; their vote adds 1 to the share. */
  votes: number
}
</script>

<script setup lang="ts">
import { motion } from 'motion-v'
import { computed, shallowRef, watch } from 'vue'
import { formatMessage } from '../blocks/messages'
import { easeIn, easeOut, layoutSpring, pressSpring } from '../core/motion'
import { useReducedMotion } from '../core/reduced-motion'
import { selectSound } from '../sounds/select'
import { useSound } from '../sounds/use-sound'
import { useControlled } from './count-shared'
import PollCount from './PollCount.vue'

/**
 * A poll you answer with one tap. Your pick's ring fills and draws a check, your bar fills first and
 * the rest follow in a wave, each percentage slides in and counts up, and the vote total ticks over.
 * Picking another option moves every bar at once.
 */
const props = withDefaults(defineProps<{
  /** Play a soft tick when the user chooses another option. Default: false. */
  sound?: boolean
  /** The choices, each with an id, label and vote count before the viewer's vote. */
  options: PollOption[]
  /** The viewer's choice, or null before they vote. */
  modelValue?: string | null
  /** The initial choice when uncontrolled. Default: null */
  defaultValue?: string | null
  /** Override any built-in string, e.g. for translation. */
  labels?: Partial<PollVoteMessages>
}>(), { modelValue: undefined, defaultValue: null })
const emit = defineEmits<{
  /** Called with the option id when the viewer votes or changes their vote. */
  'update:modelValue': [value: string | null]
}>()

const t = computed(() => ({ ...pollVoteMessages, ...props.labels }))
const reduce = useReducedMotion()
const soundOptions = { enabled: () => props.sound === true }
const playSelect = useSound(selectSound, soundOptions)
const { value, set } = useControlled<string | null>(() => props.modelValue, props.defaultValue)
const voted = computed(() => value.value !== null)

// After a first vote your bar fills first and the rest follow a beat apart.
const STAGGER = 0.06
const DRAW = { duration: 0.26, ease: easeOut, delay: 0.08 } as const
const FADE = { duration: 0.2, ease: easeOut } as const
// Clearing drains the bars quickly; exits are faster than entrances.
const DRAIN = { duration: 0.22, ease: easeIn } as const
const MARK_OFF = { duration: 0.14, ease: easeIn } as const

// Remember the vote before this one: a first vote fills in a wave, a moved vote shifts every bar together.
const from = shallowRef<string | null>(value.value)
watch(value, (_, previous) => { from.value = previous })
const moved = computed(() => from.value !== null && voted.value)

const base = computed(() => props.options.reduce((sum, option) => sum + option.votes, 0))
const total = computed(() => base.value + (voted.value ? 1 : 0))
const chosen = computed(() => props.options.find(option => option.id === value.value))
const chosenIndex = computed(() => props.options.findIndex(option => option.id === value.value))
const rows = computed(() => props.options.map((option, index) => {
  const mine = option.id === value.value
  const share = total.value === 0 ? 0 : ((option.votes + (mine ? 1 : 0)) / total.value) * 100
  const percent = voted.value ? share : 0
  // Your row leads; the others follow in order.
  const order = mine ? 0 : index < chosenIndex.value ? index + 1 : index
  const delay = reduce.value || moved.value || !voted.value ? 0 : order * STAGGER
  return { option, mine, percent, delay }
}))

function vote(id: string, mine: boolean) {
  if (mine) return
  playSelect()
  set(id)
  emit('update:modelValue', id)
}
const formatPercent = (current: number) => `${current}%`
const formatVotes = (count: number) => formatMessage(t.value.votes, { count })
</script>

<template>
  <fieldset :aria-label="t.poll" class="be-poll">
    <motion.button
      v-for="{ option, mine, percent, delay } in rows" :key="option.id" type="button" class="be-poll-row" :class="{ 'is-mine': mine, 'is-open': !voted }"
      :aria-pressed="mine" :aria-label="voted ? formatMessage(t.percent, { label: option.label, percent: Math.round(percent) }) : option.label"
      :while-press="reduce || mine ? undefined : { scale: 0.98 }" :transition="pressSpring" @click="vote(option.id, mine)"
    >
      <!-- The bar: a full-width layer scaled from the left to its share. -->
      <motion.span
        aria-hidden="true" class="be-poll-bar" :initial="false" :animate="{ scaleX: percent / 100 }"
        :transition="reduce ? { duration: 0 } : voted ? { ...layoutSpring, delay } : DRAIN"
      />
      <span class="be-poll-label">
        <!-- The radio ring: fills with a pop and draws a check when it is your pick. The check is a motion
             element inside an SVG, which Chrome makes a Tab stop once it is drawn; tabindex -1 keeps it out. -->
        <span class="be-poll-mark">
          <motion.span
            class="be-poll-mark-fill" :initial="false" :animate="{ scale: mine || reduce ? 1 : 0, opacity: mine ? 1 : 0 }"
            :transition="mine ? { scale: pressSpring, opacity: FADE } : MARK_OFF"
          />
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="be-poll-check">
            <motion.path tabindex="-1"
              d="M5 12.5l4.5 4.5L19 7.5" :initial="false" :animate="{ pathLength: mine ? 1 : 0, opacity: mine ? 1 : 0 }"
              :transition="reduce ? { duration: 0 } : mine ? DRAW : { duration: 0.1 }"
            />
          </svg>
        </span>
        <span class="be-poll-text">{{ option.label }}</span>
      </span>
      <!-- The share slides in from the right as it starts counting. -->
      <motion.span
        aria-hidden="true" class="be-poll-share" :initial="false" :animate="{ opacity: voted ? 1 : 0, x: voted || reduce ? 0 : 6 }"
        :transition="voted ? { ...FADE, delay } : MARK_OFF"
      >
        <PollCount :value="percent" :delay="delay" :reduce="reduce" :format="formatPercent" />
      </motion.span>
    </motion.button>
    <span class="be-poll-total"><PollCount :value="total" :delay="0" :reduce="reduce" :format="formatVotes" /></span>
    <span aria-live="polite" class="be-poll-sr">{{ chosen ? formatMessage(t.voted, { label: chosen.label }) : '' }}</span>
  </fieldset>
</template>

<style scoped>
.be-poll { display: flex; width: 100%; max-width: 20rem; min-width: 0; flex-direction: column; gap: 0.5rem; margin: 0; padding: 0; border: 0; }
.be-poll-row {
  position: relative; isolation: isolate; display: flex; box-sizing: border-box; height: 2.5rem; align-items: center; justify-content: space-between; gap: 0.75rem;
  overflow: hidden; border: 1px solid var(--beui-border); border-radius: 9999px; padding: 0 0.75rem; background: transparent; color: var(--beui-foreground);
  font: inherit; font-size: 0.875rem; line-height: 1.25rem; text-align: left; cursor: default; outline: none;
  transition: color 0.2s cubic-bezier(0.4, 0, 0.2, 1), background-color 0.2s cubic-bezier(0.4, 0, 0.2, 1), border-color 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}
.be-poll-row.is-mine { border-color: color-mix(in oklab, var(--beui-primary) 40%, transparent); font-weight: 500; }
@media (hover: hover) {
  .be-poll-row.is-open:hover { background: color-mix(in oklab, var(--beui-muted) 60%, transparent); }
}
.be-poll-row:focus-visible { box-shadow: 0 0 0 2px color-mix(in oklab, var(--beui-ring) 50%, transparent); }
.be-poll-bar { position: absolute; inset: 0; z-index: -1; transform-origin: left; background: var(--beui-muted); transition: background-color 0.2s cubic-bezier(0.4, 0, 0.2, 1); }
.be-poll-row.is-mine .be-poll-bar { background: color-mix(in oklab, var(--beui-primary) 15%, transparent); }
.be-poll-label { display: flex; min-width: 0; align-items: center; gap: 0.625rem; }
.be-poll-mark {
  position: relative; display: grid; box-sizing: border-box; width: 1rem; height: 1rem; flex-shrink: 0; place-items: center;
  border: 1px solid color-mix(in oklab, var(--beui-muted-foreground) 40%, transparent); border-radius: 9999px;
  transition: border-color 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}
.be-poll-row.is-mine .be-poll-mark { border-color: var(--beui-primary); }
.be-poll-mark-fill { position: absolute; inset: -1px; border-radius: 9999px; background: var(--beui-primary); }
.be-poll-check { position: relative; width: 0.625rem; height: 0.625rem; color: var(--beui-primary-foreground); }
.be-poll-text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.be-poll-share { flex-shrink: 0; color: var(--beui-muted-foreground); }
.be-poll-row.is-mine .be-poll-share { color: var(--beui-primary); }
.be-poll-total { padding: 0 0.25rem; font-size: 0.75rem; line-height: 1rem; color: var(--beui-muted-foreground); }
.be-poll-sr { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
</style>
