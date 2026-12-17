<script setup lang="ts">
import { FlightSeatMap, type SeatMapLayout, type SeatPassenger, type SeatSelection } from 'beui-vue'
import { shallowRef } from 'vue'

const layout: SeatMapLayout = {
  columns: ['A', 'B', 'C', '', 'D', 'E', 'F'],
  sections: [
    { from: 1, to: 2, type: 'premium', price: 89 },
    { from: 3, to: 4, type: 'extra-legroom', price: 39 },
    { from: 5, to: 12, type: 'standard' },
  ],
  exitRows: [4],
}

const passengers: SeatPassenger[] = [
  { id: 'p1', name: 'Alex Morgan' },
  { id: 'p2', name: 'Sam Rivera' },
]

const taken = ['1A', '2E', '3C', '4F', '5A', '5B', '6E', '7C', '7D', '8F', '9B', '10A', '10E', '11C', '12D', '12F']

const seats = shallowRef<SeatSelection>({ p1: '3B', p2: null })
</script>

<template>
  <div class="seat-map-demo">
    <FlightSeatMap v-model="seats" :layout="layout" :passengers="passengers" :taken="taken" sound />
  </div>
</template>

<style scoped>
.seat-map-demo { box-sizing: border-box; width: 100%; max-width: 56rem; }
</style>
