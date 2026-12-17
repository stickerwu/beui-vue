<script setup lang="ts">
import { computed } from 'vue'
import { BACK_H, SEAT_W } from './flight-seat-map'

/**
 * The seatback seen from behind. The upholstered backrest, in the seat's colour, rises
 * above a moulded shell and ends in a winged headrest with its cover. The shell carries
 * the seatback screen, a stowed tray table with its latch and the seat pocket.
 */
const props = defineProps<{ fabric: string, premium: boolean, lit: boolean, uid: string }>()

const w = SEAT_W - 2
const h = BACK_H
const mid = w / 2
// Upholstered backrest: slightly wider than the shell, so its colour shows round the top and down both sides.
const backrest = `M3.5 ${h} L2 13 C2 4.5 7.5 1 15 1 L${w - 15} 1 C${w - 7.5} 1 ${w - 2} 4.5 ${w - 2} 13 L${w - 3.5} ${h} Z`
// Plastic shell, starting under the headrest.
const shell = `M6 ${h} L5 18 C5 14.5 7.5 13 11 13 L${w - 11} 13 C${w - 7.5} 13 ${w - 5} 14.5 ${w - 5} 18 L${w - 6} ${h} Z`
// Headrest with wings that fold forward at each side.
const headrest = `M${mid - 19} 4.5 C${mid - 19} 2.8 ${mid - 17.5} 2 ${mid - 15} 2 L${mid + 15} 2 C${mid + 17.5} 2 ${mid + 19} 2.8 ${mid + 19} 4.5 L${mid + 19} 9.5 C${mid + 19} 11.5 ${mid + 17.5} 12 ${mid + 15.5} 11.5 L${mid + 12} 10.5 L${mid - 12} 10.5 L${mid - 15.5} 11.5 C${mid - 17.5} 12 ${mid - 19} 11.5 ${mid - 19} 9.5 Z`
const topLight = `M4.5 12 C4.5 5.5 9 3 15 3 L${w - 15} 3 C${w - 9} 3 ${w - 4.5} 5.5 ${w - 4.5} 12`
const lip = `M5.5 16.5 C5.5 14.5 8 13.5 11 13.5 L${w - 11} 13.5 C${w - 8} 13.5 ${w - 5.5} 14.5 ${w - 5.5} 16.5`
const glare = `M${mid - 6} 27.2 L${mid + 1.5} 17.8 L${mid + 4.5} 17.8 L${mid - 3} 27.2 Z`
const pocketDark = `M${mid - 15} ${h - 4.5} Q${mid} ${h - 2.5} ${mid + 15} ${h - 4.5}`
const pocketLight = `M${mid - 15} ${h - 3.5} Q${mid} ${h - 1.5} ${mid + 15} ${h - 3.5}`

const plastic = computed(() => `color-mix(in oklab, ${props.fabric} 38%, var(--beui-background))`)
</script>

<template>
  <svg aria-hidden="true" :width="w" :height="h" :viewBox="`0 0 ${w} ${h}`" class="be-seat-svg">
    <defs>
      <linearGradient :id="`${uid}-fabric`" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" :stop-color="`color-mix(in oklab, ${fabric} 75%, white)`" />
        <stop offset="0.3" :stop-color="fabric" />
        <stop offset="1" :stop-color="`color-mix(in oklab, ${fabric} 62%, black)`" />
      </linearGradient>
      <linearGradient :id="`${uid}-shell`" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" :stop-color="`color-mix(in oklab, ${plastic} 86%, white)`" />
        <stop offset="1" :stop-color="`color-mix(in oklab, ${plastic} 78%, black)`" />
      </linearGradient>
      <linearGradient :id="`${uid}-side`" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="black" stop-opacity="0.3" />
        <stop offset="0.14" stop-color="black" stop-opacity="0" />
        <stop offset="0.86" stop-color="black" stop-opacity="0" />
        <stop offset="1" stop-color="black" stop-opacity="0.3" />
      </linearGradient>
    </defs>
    <path :d="backrest" :fill="`url(#${uid}-fabric)`" />
    <path :d="backrest" :fill="`url(#${uid}-side)`" />
    <!-- Light catching the top of the backrest. -->
    <path :d="topLight" fill="none" stroke="white" stroke-opacity="0.4" />
    <!-- Headrest, its stitched edge and its cover. -->
    <path :d="headrest" :fill="`color-mix(in oklab, ${fabric} 88%, white)`" stroke="black" stroke-opacity="0.18" stroke-width="0.75" />
    <rect :x="mid - 11" y="3.4" width="22" height="6" rx="2" fill="white" :fill-opacity="premium ? 0.92 : 0.55" />
    <!-- Moulded shell with a lip along its top. -->
    <path :d="shell" :fill="`url(#${uid}-shell)`" />
    <path :d="shell" :fill="`url(#${uid}-side)`" />
    <path :d="lip" fill="none" stroke="white" stroke-opacity="0.3" />
    <!-- Screen in its bezel: dark with a glare, or lit up for the seat you picked. -->
    <rect :x="mid - 10.5" y="16" width="21" height="13" rx="2.4" fill="#16181d" stroke="black" stroke-opacity="0.35" stroke-width="0.75" />
    <template v-if="lit">
      <rect :x="mid - 9" y="17.4" width="18" height="10.2" rx="1.4" fill="var(--beui-primary)" />
      <rect :x="mid - 9" y="17.4" width="18" height="4" rx="1.4" fill="white" fill-opacity="0.25" />
    </template>
    <template v-else>
      <rect :x="mid - 9" y="17.4" width="18" height="10.2" rx="1.4" fill="#0a0c10" />
      <path :d="glare" fill="white" fill-opacity="0.09" />
    </template>
    <!-- Stowed tray table and its latch. -->
    <rect :x="mid - 16" y="31" width="32" height="8.5" rx="2" fill="black" fill-opacity="0.07" stroke="black" stroke-opacity="0.24" stroke-width="0.75" />
    <rect :x="mid - 3.5" y="30" width="7" height="2.6" rx="1" fill="black" fill-opacity="0.5" />
    <!-- Seat pocket. -->
    <path :d="pocketDark" fill="none" stroke="black" stroke-opacity="0.28" stroke-width="0.9" />
    <path :d="pocketLight" fill="none" stroke="white" stroke-opacity="0.18" stroke-width="0.75" />
  </svg>
</template>

<style scoped>
.be-seat-svg { display: block; overflow: visible; }
</style>
