<script lang="ts">
/** English defaults. Override per instance with `labels`. */
export const messageStatusMessages = {
  sending: 'Sending',
  sent: 'Sent',
  delivered: 'Delivered',
  read: 'Read',
}
export type MessageStatusMessages = typeof messageStatusMessages
export type MessageStatusValue = 'sending' | 'sent' | 'delivered' | 'read'
</script>

<script setup lang="ts">
/**
 * The delivery state of a sent message, as round badges. A progress ring fills while it sends, then
 * closes into a filled badge with a check for Sent; a second badge slides out from behind it for
 * Delivered; and both fill with the accent colour, one after the other, when it is read.
 */
import { motion } from 'motion-v'
import { computed } from 'vue'
import { easeIn, easeOut, swapSpring } from '../core/motion'
import { useReducedMotion } from '../core/reduced-motion'
import MessageStatusBadge from './MessageStatusBadge.vue'
import TextMorph from './TextMorph.vue'

const props = withDefaults(defineProps<{
  /** Delivery stage. Moving forward animates the badges to the next state. */
  status: MessageStatusValue
  /** Show the status as a word next to the badges. */
  showLabel?: boolean
  /** Override any built-in string, e.g. for translation. */
  labels?: Partial<MessageStatusMessages>
}>(), { showLabel: false })

const FADE = { duration: 0.16, ease: easeOut } as const
const QUICK_OUT = { duration: 0.12, ease: easeIn } as const
// For Read the colour lands on the back badge first, then the front.
const READ_STAGGER = 0.1
// Badge geometry, in px: two 20px badges overlap by half when delivered.
const BADGE = 20
const WIDTH = 30
const CENTER = (WIDTH - BADGE) / 2
const FRONT = WIDTH - BADGE

const t = computed(() => ({ ...messageStatusMessages, ...props.labels }))
const reduce = useReducedMotion()
const sending = computed(() => props.status === 'sending')
const read = computed(() => props.status === 'read')
const double = computed(() => props.status === 'delivered' || read.value)
const label = computed(() => t.value[props.status])

// The back badge: tucked behind the front one until delivered.
const back = computed(() => double.value
  ? { x: 0, scale: 1, opacity: 1 }
  : { x: reduce.value ? 0 : CENTER, scale: reduce.value ? 1 : 0.6, opacity: 0 })
const backTransition = computed(() => double.value ? (reduce.value ? FADE : { ...swapSpring, opacity: FADE }) : QUICK_OUT)
</script>

<template>
  <!-- With a label the words name it; icon only, it is an image named for its status. -->
  <span class="be-message-status" :data-read="read || undefined" :role="showLabel ? undefined : 'img'" :aria-label="showLabel ? undefined : label">
    <span aria-hidden="true" class="be-message-status-icon" :style="{ width: `${WIDTH}px` }">
      <motion.span class="be-message-status-slot" :initial="false" :animate="back" :transition="backTransition">
        <MessageStatusBadge filled :ring="false" :progress="1" :read="read" :delay="0" :reduce="reduce" />
      </motion.span>
      <!-- The front badge: centred alone, moves aside for the second. -->
      <motion.span class="be-message-status-slot" :initial="false" :animate="{ x: double ? FRONT : CENTER }" :transition="reduce ? { duration: 0 } : swapSpring">
        <MessageStatusBadge :filled="!sending" ring :progress="sending ? 0.85 : 1" :read="read" :delay="READ_STAGGER" :reduce="reduce" />
      </motion.span>
    </span>
    <TextMorph v-if="showLabel">{{ label }}</TextMorph>
  </span>
</template>

<style scoped>
.be-message-status { display: inline-flex; align-items: center; gap: .375rem; font-size: .875rem; line-height: 1.25rem; color: var(--beui-muted-foreground); transition: color .3s cubic-bezier(.4, 0, .2, 1); }
.be-message-status[data-read] { color: var(--beui-primary); }
.be-message-status-icon { position: relative; display: inline-flex; height: 1.25rem; flex-shrink: 0; }
.be-message-status-slot { position: absolute; top: 0; left: 0; }
</style>
