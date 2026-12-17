<script setup lang="ts">
import { AnimatePresence, motion } from 'motion-v'
import Tooltip from '../controls/tooltip/Tooltip.vue'
import { easeOut } from '../core/motion'
import { initials, type FlightSeatMapMessages, type Seat, type SeatPassenger, type SeatSelection } from './flight-seat-map'

/**
 * The booking summary beside the cabin: one row per passenger with their seat, a
 * switcher when there are several, a remove button, and the total of the seats chosen.
 */
const props = defineProps<{
  passengers: SeatPassenger[]
  selection: SeatSelection
  seats: Map<string, Seat>
  /** The passenger being seated. */
  activeId?: string
  reduce: boolean
  /** Looks up a message and fills its `{name}` placeholders. */
  t: (key: keyof FlightSeatMapMessages, values?: Record<string, string | number>) => string
  /** Formats a seat price, or "Included" for a free seat. */
  money: (price: number) => string
  /** The formatted total of every chosen seat. */
  total: string
}>()

const emit = defineEmits<{ select: [id: string], clear: [id: string] }>()

function seatOf(passenger: SeatPassenger) {
  const id = props.selection[passenger.id]
  return id ? props.seats.get(id) : undefined
}
const switcher = () => props.passengers.length > 1
const firstName = (name: string) => name.split(' ')[0] ?? name
</script>

<template>
  <div class="be-pax">
    <ul :aria-label="t('passengers')" class="be-pax-list">
      <li v-for="p in passengers" :key="p.id" class="be-pax-item" :class="{ 'is-active': p.id === activeId && switcher() }">
        <!-- Picking a row makes that passenger the one being seated. -->
        <component
          :is="switcher() ? 'button' : 'span'"
          class="be-pax-main"
          :class="{ 'is-button': switcher() }"
          :type="switcher() ? 'button' : undefined"
          :aria-pressed="switcher() ? p.id === activeId : undefined"
          @click="switcher() && emit('select', p.id)"
        >
          <span aria-hidden="true" class="be-pax-avatar" :class="{ 'is-active': p.id === activeId && switcher() }">{{ initials(p.name) }}</span>
          <span class="be-pax-text">
            <span class="be-pax-name">{{ p.name }}</span>
            <span class="be-pax-sub">
              <template v-if="seatOf(p)">{{ t(seatOf(p)!.position) }}, {{ t(seatOf(p)!.type) }}</template>
              <template v-else-if="p.id === activeId">{{ t('hint', { name: firstName(p.name) }) }}</template>
              <template v-else>{{ t('noSeat') }}</template>
            </span>
          </span>
          <AnimatePresence :initial="false" mode="popLayout">
            <motion.span
              v-if="seatOf(p)"
              :key="seatOf(p)!.id"
              class="be-pax-seat"
              :initial="{ opacity: 0, y: reduce ? 0 : 6, filter: reduce ? 'blur(0px)' : 'blur(4px)' }"
              :animate="{ opacity: 1, y: 0, filter: 'blur(0px)' }"
              :exit="{ opacity: 0, y: reduce ? 0 : -6, filter: reduce ? 'blur(0px)' : 'blur(4px)', transition: { duration: 0.12, ease: easeOut } }"
              :transition="{ duration: 0.2, ease: easeOut }"
            >
              <span class="be-pax-seat-id">{{ seatOf(p)!.id }}</span>
              <span class="be-pax-seat-price">{{ money(seatOf(p)!.price) }}</span>
            </motion.span>
          </AnimatePresence>
        </component>
        <Tooltip v-if="seatOf(p)" :content="t('clear', { name: p.name })">
          <button type="button" class="be-pax-clear" :aria-label="t('clear', { name: p.name })" @click="emit('clear', p.id)">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
          </button>
        </Tooltip>
      </li>
    </ul>
    <div class="be-pax-total">
      <span class="be-pax-total-label">{{ t('total') }}</span>
      <span class="be-pax-total-value">{{ total }}</span>
    </div>
  </div>
</template>

<style scoped>
.be-pax { overflow: hidden; border: 1px solid var(--beui-border); border-radius: 1rem; }
.be-pax-list { margin: 0; padding: 0; list-style: none; }
.be-pax-item { display: flex; height: 3.5rem; align-items: center; gap: .25rem; padding-right: .5rem; transition: background-color .2s; }
.be-pax-item + .be-pax-item { border-top: 1px solid var(--beui-border); }
.be-pax-item.is-active { background: color-mix(in oklab, var(--beui-primary) 6%, transparent); }
.be-pax-main {
  display: flex; min-width: 0; flex: 1; align-items: center; gap: .625rem; align-self: stretch; padding: 0 .25rem 0 .75rem;
  border: 0; background: none; color: inherit; font: inherit; text-align: left;
}
.be-pax-main.is-button { cursor: pointer; outline: none; }
.be-pax-main.is-button:focus-visible { box-shadow: inset 0 0 0 2px var(--beui-muted-foreground); }
.be-pax-avatar {
  display: flex; width: 1.75rem; height: 1.75rem; flex-shrink: 0; align-items: center; justify-content: center; border-radius: 9999px;
  background: var(--beui-muted); color: var(--beui-muted-foreground); font-size: 10px; font-weight: 600; transition: background-color .2s, color .2s;
}
.be-pax-avatar.is-active { background: var(--beui-primary); color: var(--beui-primary-foreground, var(--beui-background)); }
.be-pax-text { min-width: 0; flex: 1; }
.be-pax-name { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; }
.be-pax-sub { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: .75rem; line-height: 1rem; color: var(--beui-muted-foreground); }
.be-pax-seat { text-align: right; }
.be-pax-seat-id { display: block; font-weight: 600; font-variant-numeric: tabular-nums; }
.be-pax-seat-price { display: block; font-size: .75rem; line-height: 1rem; font-variant-numeric: tabular-nums; color: var(--beui-muted-foreground); }
.be-pax-clear {
  display: flex; width: 1.75rem; height: 1.75rem; flex-shrink: 0; align-items: center; justify-content: center; padding: 0; border: 0;
  border-radius: 9999px; background: none; color: var(--beui-muted-foreground); cursor: pointer; transition: background-color .15s, color .15s;
}
.be-pax-clear:hover { background: var(--beui-muted); color: var(--beui-foreground); }
.be-pax-clear:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--beui-muted-foreground); }
.be-pax-total { display: flex; align-items: center; justify-content: space-between; padding: .625rem .75rem; border-top: 1px solid var(--beui-border); }
.be-pax-total-label { color: var(--beui-muted-foreground); }
.be-pax-total-value { font-weight: 600; font-variant-numeric: tabular-nums; }
</style>
