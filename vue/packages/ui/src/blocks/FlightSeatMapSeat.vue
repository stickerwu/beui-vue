<script setup lang="ts">
import { AnimatePresence, motion } from 'motion-v'
import { computed, useId } from 'vue'
import Tooltip from '../controls/tooltip/Tooltip.vue'
import { easeOut, panelSpring, swapSpring } from '../core/motion'
import FlightSeatMapBack from './FlightSeatMapBack.vue'
import { BACK_H, FABRIC, HAIR, HEAD, PEEK, SEAT_D, SEAT_W, SKIN, hash, type Seat, type SeatState } from './flight-seat-map'

/**
 * One seat of the cabin: cushion on the floor, armrests, and a seatback that stands
 * up with the cabin's intro. A traveller already seated shows hair behind it; the
 * passenger being seated pops a head up over it.
 */
const props = defineProps<{
  seat: Seat
  state: SeatState
  /** Initials of the passenger sitting here, if any. */
  holder?: string
  /** Accessible name of the seat button. */
  label: string
  tipTitle: string
  tipValue: string
  tipMeta: string
  tabIndex: number
  /** Seats lie flat until the cabin comes into view, then stand row by row. */
  risen: boolean
  /** Delay (s) before this seat stands during the intro; null outside the intro. */
  introDelay: number | null
  reduce: boolean
}>()

const emit = defineEmits<{ pick: [], focus: [] }>()

const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
const fabric = computed(() => (props.state === 'taken' ? FABRIC.taken : props.state === 'mine' ? FABRIC.picked : FABRIC[props.seat.type]))
// Your own seat reclines a little.
const upright = computed(() => (props.state === 'mine' ? -102 : -90))
const backTransition = computed(() =>
  props.introDelay !== null ? { ...panelSpring, delay: props.introDelay } : props.reduce ? { duration: 0 } : swapSpring,
)
const strangerSeed = computed(() => (props.state === 'taken' ? hash(props.seat.id) : 0))
const hair = computed(() => HAIR[strangerSeed.value % HAIR.length])
const skin = computed(() => SKIN[(strangerSeed.value >> 3) % SKIN.length])
const hairPaint = computed(() => `radial-gradient(circle at 50% 28%, color-mix(in oklab, ${hair.value} 72%, white), ${hair.value} 62%, color-mix(in oklab, ${hair.value} 80%, black))`)
const cushionPaint = computed(() => `linear-gradient(180deg, color-mix(in oklab, ${fabric.value} 78%, white), ${fabric.value} 60%, color-mix(in oklab, ${fabric.value} 82%, black))`)
const exitTransition = { duration: 0.16, ease: easeOut }
const armrests = ['left', 'right'] as const
</script>

<template>
  <Tooltip :side-offset="14" arrow>
    <template #content>
      <span class="be-seat-tip">
        <span class="be-seat-tip-row"><strong>{{ tipTitle }}</strong><span class="be-seat-tip-value">{{ tipValue }}</span></span>
        <span class="be-seat-tip-meta">{{ tipMeta }}</span>
      </span>
    </template>
    <motion.button
      type="button"
      :data-seat="seat.id"
      :tabindex="tabIndex"
      :aria-label="label"
      :aria-disabled="state === 'taken' ? true : undefined"
      class="be-seat"
      :class="{ 'is-taken': state === 'taken', 'is-mine': state === 'mine' }"
      :style="{ width: `${SEAT_W}px`, height: `${SEAT_D}px` }"
      @click="emit('pick')"
      @focus="emit('focus')"
    >
      <!-- Soft shadow the seat casts on the floor. -->
      <span aria-hidden="true" class="be-seat-shadow" />
      <!-- Cushion, on the floor, with its stitched seam. -->
      <span aria-hidden="true" class="be-seat-cushion" :style="{ background: cushionPaint }">
        <span class="be-seat-seam" />
        <span class="be-seat-shine" />
      </span>
      <!-- A ring spreads across the floor when a passenger lands in the seat. -->
      <AnimatePresence>
        <motion.span
          v-if="state === 'mine' && !reduce"
          :key="holder"
          aria-hidden="true"
          class="be-seat-ring"
          :initial="{ opacity: 0.9, scale: 0.7 }"
          :animate="{ opacity: 0, scale: 1.9 }"
          :exit="{ opacity: 0, transition: { duration: 0 } }"
          :transition="{ duration: 0.7, ease: easeOut }"
        />
      </AnimatePresence>
      <!-- Armrests, raised off the floor: a padded top and a darker cap at the front. -->
      <span v-for="edge in armrests" :key="edge" aria-hidden="true" class="be-seat-arm" :class="edge"><span class="be-seat-arm-cap" /></span>
      <!-- Seatback, standing at the cushion's rear edge, with the head behind it. -->
      <motion.span
        aria-hidden="true"
        class="be-seat-back"
        :style="{ height: `${BACK_H + PEEK}px` }"
        :initial="false"
        :animate="{ rotateX: risen ? upright : 0 }"
        :transition="backTransition"
      >
        <!-- A traveller already seated, seen from behind: hair and a little of each ear. -->
        <span v-if="state === 'taken'" class="be-seat-stranger" :style="{ width: `${HEAD + 6}px`, height: `${HEAD}px` }">
          <span class="be-seat-ear left" :style="{ background: skin }" />
          <span class="be-seat-ear right" :style="{ background: skin }" />
          <span class="be-seat-hair" :style="{ background: hairPaint }" />
        </span>
        <AnimatePresence :initial="false">
          <motion.span
            v-if="holder"
            :key="holder"
            class="be-seat-head"
            :class="state === 'mine' ? 'is-mine' : 'is-other'"
            :style="{ width: `${HEAD}px`, height: `${HEAD}px` }"
            :initial="reduce ? { opacity: 0 } : { y: HEAD + 4 }"
            :animate="reduce ? { opacity: 1 } : { y: 0 }"
            :exit="reduce ? { opacity: 0 } : { y: HEAD + 4, transition: exitTransition }"
            :transition="reduce ? { duration: 0.15 } : swapSpring"
          >{{ holder }}</motion.span>
        </AnimatePresence>
        <span class="be-seat-rest" :style="{ height: `${BACK_H}px` }">
          <FlightSeatMapBack :fabric="fabric" :premium="seat.type === 'premium'" :lit="state === 'mine'" :uid="uid" />
        </span>
      </motion.span>
    </motion.button>
  </Tooltip>
</template>

<style scoped>
.be-seat {
  position: relative; display: block; flex-shrink: 0; padding: 0; border: 0; background: none; font: inherit;
  outline: none; cursor: pointer; transform-style: preserve-3d;
}
.be-seat.is-taken { cursor: not-allowed; }
.be-seat-shadow { position: absolute; left: 2px; right: 2px; top: 6px; bottom: -3px; border-radius: 10px; background: rgb(0 0 0 / .3); filter: blur(3px); }
.be-seat-cushion { position: absolute; left: 5px; right: 5px; top: 3px; bottom: 2px; overflow: hidden; border-radius: 10px; transition: background .2s; }
.be-seat-seam { position: absolute; left: 4px; right: 4px; top: 38%; display: block; height: 1px; background: rgb(0 0 0 / .15); }
.be-seat-shine { position: absolute; left: 4px; right: 4px; top: 2px; display: block; height: 1px; background: rgb(255 255 255 / .4); }
.be-seat-ring { position: absolute; inset: 0; pointer-events: none; border: 2px solid var(--beui-primary); border-radius: 10px; }
.be-seat-arm {
  position: absolute; top: 6px; bottom: 1px; display: block; width: 6px; overflow: hidden; border-radius: 9999px;
  box-shadow: 0 2px 3px rgb(0 0 0 / .3); transform: translateZ(10px);
  background: linear-gradient(90deg, color-mix(in oklab, var(--beui-foreground) 34%, var(--beui-background)), color-mix(in oklab, var(--beui-foreground) 52%, var(--beui-background)) 50%, color-mix(in oklab, var(--beui-foreground) 30%, var(--beui-background)));
}
.be-seat-arm.left { left: 0; }
.be-seat-arm.right { right: 0; }
.be-seat-arm-cap { position: absolute; left: 0; right: 0; top: 0; display: block; height: 9px; border-radius: 9999px; background: rgb(0 0 0 / .35); }
.be-seat-back { position: absolute; left: 1px; right: 1px; bottom: 0; display: block; transform-origin: 50% 100%; }
.be-seat-rest { position: absolute; left: 0; right: 0; bottom: 0; display: block; border-radius: 14px 14px 4px 4px; transition: box-shadow .2s; }
.be-seat.is-mine .be-seat-rest { box-shadow: 0 0 20px color-mix(in oklab, var(--beui-primary) 50%, transparent); }
.be-seat:focus-visible .be-seat-rest { box-shadow: 0 0 0 2px var(--beui-background), 0 0 0 4px var(--beui-muted-foreground); }
.be-seat-stranger { position: absolute; left: 50%; top: 0; display: block; transform: translateX(-50%); }
.be-seat-ear { position: absolute; top: 44%; display: block; width: 7px; height: 7px; border-radius: 9999px; }
.be-seat-ear.left { left: 0; }
.be-seat-ear.right { right: 0; }
.be-seat-hair { position: absolute; left: 3px; right: 3px; top: 0; bottom: 0; display: block; border-radius: 46% 46% 42% 42%; }
.be-seat-head {
  position: absolute; left: 50%; top: 0; margin-left: -12.5px; display: flex; align-items: center; justify-content: center;
  border-radius: 9999px; font-size: 9px; font-weight: 700; line-height: 1;
}
.be-seat-head.is-mine { background: var(--beui-background); color: var(--beui-primary); box-shadow: 0 0 0 2px var(--beui-primary); }
.be-seat-head.is-other { background: var(--beui-primary); color: var(--beui-primary-foreground, var(--beui-background)); }
.be-seat-tip { display: flex; flex-direction: column; gap: .125rem; white-space: nowrap; }
.be-seat-tip-row { display: flex; align-items: baseline; justify-content: space-between; gap: 1rem; }
.be-seat-tip-value { font-variant-numeric: tabular-nums; color: var(--beui-muted-foreground); }
.be-seat-tip-meta { font-weight: 400; color: var(--beui-muted-foreground); }
</style>
