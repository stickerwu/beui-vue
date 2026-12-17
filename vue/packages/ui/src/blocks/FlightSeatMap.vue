<script setup lang="ts">
import { motion, useInView, useSpring } from 'motion-v'
import { computed, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue'
import { useValue } from '../agents/shared'
import { useReducedMotion } from '../core/reduced-motion'
import { buzzSound } from '../sounds/buzz'
import { dismissSound } from '../sounds/dismiss'
import { popSound } from '../sounds/pop'
import { selectSound } from '../sounds/select'
import { useSound } from '../sounds/use-sound'
import FlightSeatMapPassengers from './FlightSeatMapPassengers.vue'
import FlightSeatMapSeat from './FlightSeatMapSeat.vue'
import {
  AISLE_W,
  CABIN_SETTLE,
  END,
  FABRIC,
  NAV_KEYS,
  PAD,
  PERSPECTIVE,
  PITCH,
  SEAT_D,
  SEAT_W,
  buildCabin,
  flightSeatMapMessages,
  initials,
  stepSeat,
  type CabinRow,
  type FlightSeatMapMessages,
  type Seat,
  type SeatMapLayout,
  type SeatPassenger,
  type SeatSelection,
  type SeatState,
} from './flight-seat-map'
import { formatMessage } from './messages'

/**
 * A 3D aircraft cabin for picking seats on a booking. The floor tips away from the
 * viewer, every seat stands as a cushion and seatback, and a passenger's head pops up
 * over the seat they pick. The grid is one tab stop with arrow key movement, and a
 * summary totals the chosen seats.
 */
const props = withDefaults(defineProps<{
  /** The cabin layout: seat columns, aisles, sections, exit rows and skipped rows. */
  layout: SeatMapLayout
  /** Everyone who needs a seat. One passenger makes it a single-seat picker. */
  passengers: SeatPassenger[]
  /** Seat ids that are already taken, such as ["3C", "12A"]. Default: []. */
  taken?: string[]
  /** Selected seats, for controlled use (`v-model`). */
  modelValue?: SeatSelection
  /** Alias of `modelValue`. */
  value?: SeatSelection
  /** Selected seats at first, when uncontrolled. Default: {}. */
  defaultValue?: SeatSelection
  /** ISO 4217 currency code for seat prices. Default: "USD". */
  currency?: string
  /** Locale that formats the prices. Default: "en-US". */
  locale?: string
  /** How far the cabin floor tips away from the viewer, in degrees. 0 draws it flat from above. Default: 42. */
  tilt?: number
  /** Play a pop when a head lands in a seat, a flick when a seat is given up, a click when switching passengers and a buzz on a taken seat. Default: false. */
  sound?: boolean
  /** Override any built-in string. */
  labels?: Partial<FlightSeatMapMessages>
  /** Classes merged onto the root element. */
  className?: string
}>(), { taken: () => [], currency: 'USD', locale: 'en-US', tilt: 42, sound: false })

const emit = defineEmits<{
  'update:modelValue': [value: SeatSelection]
  /** The whole selection, whenever a passenger's seat changes. */
  valueChange: [value: SeatSelection]
}>()

const reduce = useReducedMotion()
const messages = computed(() => ({ ...flightSeatMapMessages, ...props.labels }))
function t(key: keyof FlightSeatMapMessages, values?: Record<string, string | number>) {
  const template = messages.value[key]
  return values ? formatMessage(template, values) : template
}

const { value: selection, set: setSelection } = useValue<SeatSelection>(
  () => props.modelValue ?? props.value,
  props.defaultValue ?? {},
  next => {
    emit('update:modelValue', next)
    emit('valueChange', next)
  },
)

const cabin = computed(() => buildCabin(props.layout))
const takenSet = computed(() => new Set(props.taken))
const playPick = useSound(popSound, { enabled: () => props.sound })
const playClear = useSound(dismissSound, { enabled: () => props.sound })
const playSwitch = useSound(selectSound, { enabled: () => props.sound })
const playTaken = useSound(buzzSound, { enabled: () => props.sound, volume: 0.6 })

const formatter = computed(() => new Intl.NumberFormat(props.locale, { style: 'currency', currency: props.currency, maximumFractionDigits: 0 }))
const formatMoney = (price: number) => formatter.value.format(price)
const money = (price: number) => (price > 0 ? formatMoney(price) : t('included'))

// Seat id to the passenger sitting there.
const occupant = computed(() => {
  const map = new Map<string, SeatPassenger>()
  for (const p of props.passengers) {
    const seat = selection.value[p.id]
    if (seat) map.set(seat, p)
  }
  return map
})

// Who is being seated. Falls back to the first passenger without a seat when the
// chosen one leaves the list.
const activeId = shallowRef<string | null>(null)
const active = computed(() =>
  props.passengers.find(p => p.id === activeId.value)
  ?? props.passengers.find(p => !selection.value[p.id])
  ?? props.passengers[0])

// The roving tab stop, held as the seat id: the cursor, else the active passenger's
// seat, else the first free seat.
const cursor = shallowRef<string | null>(null)
const firstFree = computed(() =>
  cabin.value.grid.flat().find(s => !takenSet.value.has(s.id) && !occupant.value.has(s.id)) ?? cabin.value.grid[0]?.[0])
const tabStop = computed(() => {
  const at = cursor.value
  if (at && cabin.value.seats.has(at)) return at
  const own = active.value ? selection.value[active.value.id] : null
  if (own && cabin.value.seats.has(own)) return own
  return firstFree.value?.id ?? null
})

const announcement = shallowRef('')
const stageRef = useTemplateRef<HTMLElement>('stage')
const planeRef = useTemplateRef<{ $el?: HTMLElement } | HTMLElement>('plane')
const hullRef = useTemplateRef<HTMLElement>('hull')
const gridRef = useTemplateRef<HTMLElement>('grid')

function elementOf(reference: { $el?: HTMLElement } | HTMLElement | null | undefined) {
  return reference instanceof HTMLElement ? reference : reference?.$el
}

// 3D transforms leave layout alone, so the stage takes the height the tipped plane
// really covers on screen, worked out from its flat size: with the camera at the
// stage's bottom edge, a floor of length h tipped by theta spans
// h * cos(theta) * p / (p + h * sin(theta)). The plane also shrinks to fit narrow stages.
const frame = shallowRef<{ fit: number, height: number } | null>(null)
let observer: ResizeObserver | undefined
function measure() {
  const stage = stageRef.value
  const plane = elementOf(planeRef.value)
  const hull = hullRef.value
  if (!stage || !plane || !hull) return
  const fit = hull.offsetWidth > 0 ? Math.min(1, (stage.clientWidth - 16) / hull.offsetWidth) : 1
  const h = plane.offsetHeight
  const theta = (props.tilt * Math.PI) / 180
  // `scale` shrinks the plane across the screen but not in depth, so the fit applies
  // to the rise on screen and the full length to the depth.
  const height = Math.ceil((h * fit * Math.cos(theta) * PERSPECTIVE) / (PERSPECTIVE + h * Math.sin(theta))) + 36
  const current = frame.value
  if (!current || current.fit !== fit || current.height !== height) frame.value = { fit, height }
}
onMounted(() => {
  measure()
  observer = new ResizeObserver(measure)
  if (stageRef.value) observer.observe(stageRef.value)
  const plane = elementOf(planeRef.value)
  if (plane) observer.observe(plane)
})
onBeforeUnmount(() => observer?.disconnect())
watch(() => props.tilt, measure)

// The cabin tips into place and the seats stand up once it is on screen.
const inView = useInView(stageRef, { once: true, amount: 0.25 })
const intro = shallowRef<'waiting' | 'running' | 'done'>(reduce.value ? 'done' : 'waiting')
watch([reduce, inView], ([reduced, visible]) => {
  if (reduced) intro.value = 'done'
  else if (visible && intro.value === 'waiting') intro.value = 'running'
}, { immediate: true })
const introSpan = computed(() => cabin.value.rows.length * 0.045 + 0.7)
watch(intro, (phase, _before, onCleanup) => {
  if (phase !== 'running') return
  const id = window.setTimeout(() => { intro.value = 'done' }, introSpan.value * 1000)
  onCleanup(() => window.clearTimeout(id))
}, { immediate: true })
const risen = computed(() => intro.value !== 'waiting')

// The cabin settles from a steeper angle while its seats stand up.
const rotateX = useSpring(reduce.value ? props.tilt : props.tilt + 20, CABIN_SETTLE)
watch([intro, reduce, () => props.tilt], () => {
  if (intro.value === 'waiting') return
  // Reduced motion is only known after mount, and can be switched on mid-flight, so the spring may already be moving from the steep angle.
  if (reduce.value) rotateX.jump(props.tilt)
  else rotateX.set(props.tilt)
}, { immediate: true })

// A key moved the cursor: move focus to its seat after the commit.
let focusNext = false
watch(tabStop, (id) => {
  const grid = gridRef.value
  if (!focusNext || !id || !grid?.contains(document.activeElement)) return
  focusNext = false
  grid.querySelector<HTMLButtonElement>(`[data-seat="${CSS.escape(id)}"]`)?.focus()
}, { flush: 'post' })

function assign(seat: Seat) {
  const current = active.value
  if (!current) return
  if (takenSet.value.has(seat.id)) {
    playTaken()
    return
  }
  const holder = occupant.value.get(seat.id)
  if (holder && holder.id !== current.id) {
    playSwitch()
    activeId.value = holder.id
    return
  }
  if (holder?.id === current.id) {
    playClear()
    setSelection({ ...selection.value, [current.id]: null })
    announcement.value = t('announceCleared', { name: current.name })
    return
  }
  playPick()
  const next = { ...selection.value, [current.id]: seat.id }
  setSelection(next)
  announcement.value = t('announce', { seat: seat.id, name: current.name })
  // Move on to the next passenger still waiting for a seat.
  const start = props.passengers.findIndex(p => p.id === current.id)
  const waiting = [...props.passengers.slice(start + 1), ...props.passengers.slice(0, start)].find(p => !next[p.id])
  activeId.value = waiting?.id ?? current.id
}

function pick(seat: Seat) {
  cursor.value = seat.id
  assign(seat)
}

function clear(id: string) {
  const passenger = props.passengers.find(p => p.id === id)
  if (!passenger) return
  playClear()
  setSelection({ ...selection.value, [id]: null })
  activeId.value = id
  announcement.value = t('announceCleared', { name: passenger.name })
}

function choose(id: string) {
  if (id !== active.value?.id) playSwitch()
  activeId.value = id
}

function onKeydown(event: KeyboardEvent) {
  if (!NAV_KEYS.has(event.key)) return
  event.preventDefault()
  // The cursor follows focus and every step, so two keys in a row move two seats.
  const origin = (event.target as HTMLElement).closest<HTMLElement>('[data-seat]')?.dataset.seat
  const from = cursor.value && cabin.value.seats.has(cursor.value) ? cursor.value : (origin ?? tabStop.value)
  const at = from ? cabin.value.seats.get(from) : undefined
  if (!at) return
  focusNext = true
  cursor.value = stepSeat(cabin.value.grid, at, event.key, event.ctrlKey)?.id ?? at.id
}

function seatName(seat: Seat) {
  const holder = occupant.value.get(seat.id)
  const status = takenSet.value.has(seat.id)
    ? t('taken')
    : holder
      ? t('selectedFor', { name: holder.name })
      : t('available')
  return [t('seat', { seat: seat.id }), t(seat.position), t(seat.type), money(seat.price), status].join(', ')
}

function seatState(seat: Seat): SeatState {
  if (takenSet.value.has(seat.id)) return 'taken'
  const holder = occupant.value.get(seat.id)
  if (!holder) return 'available'
  return holder.id === active.value?.id ? 'mine' : 'other'
}

function tipValue(seat: Seat) {
  const holder = occupant.value.get(seat.id)
  return takenSet.value.has(seat.id) ? t('taken') : holder ? holder.name : money(seat.price)
}

// Seats stand one row after another, and a little left to right within a row.
function introDelay(row: CabinRow, seat: Seat) {
  return intro.value === 'running' ? row.seats.indexOf(seat) * 0.015 + seat.rowIndex * 0.045 : null
}

// Rows with more legroom, and the first row of a new section, sit further back.
const rowTop = (row: CabinRow) => PITCH[row.type] + (row.sectionStart ? 14 : 0)

const total = computed(() => props.passengers.reduce((sum, p) => {
  const seat = selection.value[p.id]
  return sum + (seat ? (cabin.value.seats.get(seat)?.price ?? 0) : 0)
}, 0))
const types = computed(() => Array.from(new Set(cabin.value.rows.map(r => r.type))))
const firstAisle = computed(() => props.layout.columns.indexOf(''))
const carpetLeft = computed(() => props.layout.columns.slice(0, firstAisle.value).filter(Boolean).length * (SEAT_W + 4))
const sides = ['left', 'right'] as const
</script>

<template>
  <div
    class="be-fsm"
    :class="className"
    :style="{
      '--hull': 'color-mix(in oklab, var(--beui-foreground) 5%, var(--beui-background))',
      '--floor': 'color-mix(in oklab, var(--beui-foreground) 9%, var(--beui-background))',
    }"
  >
    <!-- Narrow: passengers above the cabin. Wide: cabin on the left, passengers beside it. -->
    <div class="be-fsm-layout">
      <div class="be-fsm-cabin">
        <!-- The stage: the camera sits at its bottom edge, behind the rear. -->
        <div
          ref="stage"
          class="be-fsm-stage"
          :style="{
            height: frame ? `${frame.height}px` : undefined,
            perspective: `${PERSPECTIVE}px`,
            perspectiveOrigin: '50% 100%',
            visibility: frame ? undefined : 'hidden',
          }"
        >
          <motion.div
            ref="plane"
            class="be-fsm-plane"
            :style="{ x: '-50%', scale: frame?.fit ?? 1, rotateX, transformOrigin: '50% 100%' }"
          >
            <!-- Shadow on the ground far below. -->
            <span aria-hidden="true" class="be-fsm-ground" />
            <!-- Hull: the cabin floor, rounded at both ends. -->
            <div
              ref="hull"
              class="be-fsm-hull"
              :style="{ borderRadius: `50% / ${END}px`, paddingInline: `${PAD}px`, paddingBlock: `${Math.round(END * 0.62)}px` }"
            >
              <!-- A 3D grid needs plain boxes: table parts flatten transforms. -->
              <div ref="grid" role="grid" :aria-label="t('map')" class="be-fsm-grid" @keydown="onKeydown">
                <!-- Carpet down the aisle. -->
                <span v-if="firstAisle >= 0" aria-hidden="true" class="be-fsm-carpet" :style="{ left: `${carpetLeft}px`, width: `${AISLE_W}px` }" />
                <div role="row" class="be-fsm-headers">
                  <span
                    v-for="(letter, i) in layout.columns"
                    :key="i"
                    role="columnheader"
                    class="be-fsm-header"
                    :style="{ width: `${letter ? SEAT_W : AISLE_W}px` }"
                  >
                    <template v-if="letter">{{ letter }}</template>
                    <span v-else class="be-fsm-sr">{{ i === firstAisle ? t('row') : t('aisleColumn') }}</span>
                  </span>
                </div>
                <div v-for="row in cabin.rows" :key="row.row" role="row" :data-row="row.row" class="be-fsm-row" :style="{ paddingTop: `${rowTop(row)}px` }">
                  <!-- An emergency exit beside the row, marked on the floor at the cabin's edge. -->
                  <template v-if="row.exit">
                    <span
                      v-for="side in sides"
                      :key="side"
                      aria-hidden="true"
                      class="be-fsm-exit"
                      :style="{ top: `${rowTop(row) + 4}px`, height: `${SEAT_D - 8}px`, [side]: `${-PAD + 10}px` }"
                    />
                  </template>
                  <template v-for="(seat, i) in row.seats" :key="seat ? seat.id : `gap-${i}`">
                    <span v-if="!seat && i === firstAisle" role="rowheader" class="be-fsm-rowhead" :style="{ width: `${AISLE_W}px`, height: `${SEAT_D}px` }">{{ row.row }}</span>
                    <span v-else-if="!seat" role="gridcell" class="be-fsm-gap" :style="{ width: `${AISLE_W}px` }" />
                    <div v-else role="gridcell" :aria-selected="Boolean(occupant.get(seat.id))" class="be-fsm-cell">
                      <FlightSeatMapSeat
                        :seat="seat"
                        :state="seatState(seat)"
                        :holder="occupant.get(seat.id) ? initials(occupant.get(seat.id)!.name) : undefined"
                        :label="seatName(seat)"
                        :tip-title="t('seat', { seat: seat.id })"
                        :tip-value="tipValue(seat)"
                        :tip-meta="`${t(seat.position)} · ${t(seat.type)}`"
                        :tab-index="seat.id === tabStop ? 0 : -1"
                        :risen="risen"
                        :intro-delay="introDelay(row, seat)"
                        :reduce="reduce"
                        @pick="pick(seat)"
                        @focus="cursor = seat.id"
                      />
                    </div>
                  </template>
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        <ul :aria-label="t('legend')" class="be-fsm-legend">
          <li v-for="type in types" :key="type" class="be-fsm-legend-item">
            <span aria-hidden="true" class="be-fsm-swatch" :style="{ background: FABRIC[type] }" />
            {{ t(type) }}
          </li>
          <li class="be-fsm-legend-item">
            <span aria-hidden="true" class="be-fsm-swatch" :style="{ background: FABRIC.picked }" />
            {{ t('selected') }}
          </li>
          <li class="be-fsm-legend-item">
            <span aria-hidden="true" class="be-fsm-swatch" :style="{ background: FABRIC.taken }" />
            {{ t('taken') }}
          </li>
        </ul>
      </div>

      <div class="be-fsm-side">
        <FlightSeatMapPassengers
          :passengers="passengers"
          :selection="selection"
          :seats="cabin.seats"
          :active-id="active?.id"
          :reduce="reduce"
          :t="t"
          :money="money"
          :total="formatMoney(total)"
          @select="choose"
          @clear="clear"
        />
      </div>
    </div>
    <div aria-live="polite" class="be-fsm-sr">{{ announcement }}</div>
  </div>
</template>

<style scoped>
.be-fsm { container-type: inline-size; box-sizing: border-box; width: 100%; font-size: .875rem; line-height: 1.25rem; }
.be-fsm-layout { display: grid; grid-template-columns: 1fr; align-items: start; gap: 1rem; }
.be-fsm-cabin { display: flex; min-width: 0; flex-direction: column; align-items: center; gap: .75rem; }
.be-fsm-side { min-width: 0; order: -1; }
@container (min-width: 48rem) {
  .be-fsm-layout { grid-template-columns: minmax(0, 1fr) 17rem; column-gap: 1.5rem; }
  .be-fsm-cabin { grid-column: 1; grid-row: 1; }
  .be-fsm-side { grid-column: 2; grid-row: 1; order: 0; position: sticky; top: 1rem; }
}
.be-fsm-stage { position: relative; width: 100%; overflow-x: clip; }
.be-fsm-plane { position: absolute; bottom: 1rem; left: 50%; transform-style: preserve-3d; }
.be-fsm-ground {
  position: absolute; left: 1.5rem; right: 1.5rem; top: 6rem; bottom: 6rem; border-radius: 9999px;
  background: color-mix(in oklab, var(--beui-foreground) 15%, transparent); filter: blur(10px); transform: translateZ(-70px);
}
.be-fsm-hull {
  position: relative; border: 1px solid color-mix(in oklab, var(--beui-foreground) 20%, transparent);
  background: var(--hull); transform-style: preserve-3d;
}
.be-fsm-grid { position: relative; user-select: none; transform-style: preserve-3d; }
.be-fsm-carpet { position: absolute; top: 0; bottom: 0; background: var(--floor); }
.be-fsm-headers { display: flex; gap: .25rem; padding-bottom: .25rem; }
.be-fsm-header {
  display: flex; flex-shrink: 0; align-items: flex-end; justify-content: center;
  font-size: 11px; font-weight: 600; color: var(--beui-muted-foreground);
}
.be-fsm-row { position: relative; display: flex; gap: .25rem; transform-style: preserve-3d; }
.be-fsm-cell { transform-style: preserve-3d; }
.be-fsm-gap { flex-shrink: 0; }
.be-fsm-rowhead {
  display: flex; flex-shrink: 0; align-items: center; justify-content: center;
  font-size: 11px; font-weight: 600; font-variant-numeric: tabular-nums; color: var(--beui-muted-foreground);
}
.be-fsm-exit {
  position: absolute; width: 6px; border-radius: 9999px;
  background: color-mix(in oklab, var(--beui-success, oklch(59.6% .145 163.225)) 80%, transparent);
  box-shadow: 0 0 10px color-mix(in oklab, var(--beui-success, oklch(59.6% .145 163.225)) 60%, transparent);
}
.be-fsm-legend {
  display: flex; flex-wrap: wrap; justify-content: center; gap: .375rem .75rem; margin: 0; padding: 0; list-style: none;
  font-size: .75rem; line-height: 1rem; color: var(--beui-muted-foreground);
}
.be-fsm-legend-item { display: flex; align-items: center; gap: .375rem; }
.be-fsm-swatch { display: block; width: .75rem; height: .75rem; border-radius: 4px; }
.be-fsm-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
