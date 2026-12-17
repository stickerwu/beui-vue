<script setup lang="ts">
import { SwipeDeck, type SwipeDeckItem } from 'beui-vue'

interface Stay extends SwipeDeckItem {
  place: string
  price: string
  image: string
  alt: string
}

const stays: Stay[] = [
  {
    id: 'lake-cabin',
    label: 'Lake Cabin',
    place: 'Lofoten, Norway',
    price: '$180 night',
    image: 'https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=720&h=960&q=80',
    alt: 'A lakeside cabin beneath mountains, reflected in the water',
  },
  {
    id: 'studio-loft',
    label: 'Studio Loft',
    place: 'Lisbon, Portugal',
    price: '$95 night',
    image: 'https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=720&h=960&q=80',
    alt: 'Bright open-plan studio with long desks and plants',
  },
  {
    id: 'concrete-house',
    label: 'Concrete House',
    place: 'Valencia, Spain',
    price: '$240 night',
    image: 'https://images.unsplash.com/photo-1511818966892-d7d671e672a2?auto=format&fit=crop&w=720&h=960&q=80',
    alt: 'Sculptural architecture',
  },
  {
    id: 'valley-retreat',
    label: 'Valley Retreat',
    place: 'Dolomites, Italy',
    price: '$160 night',
    image: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=720&h=960&q=80',
    alt: 'Open landscape',
  },
]
</script>

<template>
  <SwipeDeck :items="stays" sound>
    <template #card="{ item }">
      <div class="stay-card">
        <img class="stay-image" :src="item.image" :alt="item.alt" draggable="false">
        <div class="stay-caption">
          <p class="stay-name">{{ item.label }}</p>
          <p class="stay-meta">{{ item.place }} · {{ item.price }}</p>
        </div>
      </div>
    </template>
  </SwipeDeck>
</template>

<style scoped>
.stay-card { position: relative; width: 100%; height: 100%; }
.stay-image { display: block; width: 100%; height: 100%; object-fit: cover; }
.stay-caption { position: absolute; inset: auto 0 0 0; padding: 2.5rem .75rem .75rem; background: linear-gradient(to top, rgb(0 0 0 / .7), transparent); color: #fff; }
.stay-caption p { margin: 0; }
.stay-name { font-size: .875rem; line-height: 1.25rem; font-weight: 600; }
.stay-meta { font-size: .75rem; line-height: 1rem; color: rgb(255 255 255 / .8); }
</style>
