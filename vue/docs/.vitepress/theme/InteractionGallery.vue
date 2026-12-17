<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { Tabs } from 'beui-vue'
import type { CatalogPage } from './catalog'
import InteractionCard from './InteractionCard.vue'
import { useLocale } from './i18n'

// Upstream's InteractionGallery: every micro interaction live in its own card, in a masonry
// of columns, with pills that filter by how it is used.
const { pages } = defineProps<{ pages: CatalogPage[] }>()
const { t } = useLocale()

type Kind = 'tap' | 'select' | 'feedback'
/** How each interaction is used, and how tall its card is (Tailwind h-48 … h-72, in rem). */
const CARDS: Record<string, { kind: Kind; height: number }> = {
  'like-button': { kind: 'tap', height: 14 },
  'bookmark-button': { kind: 'tap', height: 12 },
  'upvote-button': { kind: 'tap', height: 16 },
  'copy-button': { kind: 'tap', height: 12 },
  'text-morph': { kind: 'feedback', height: 16 },
  'follow-button': { kind: 'tap', height: 12 },
  'star-rating': { kind: 'select', height: 14 },
  'add-to-cart': { kind: 'tap', height: 16 },
  'delete-button': { kind: 'feedback', height: 14 },
  'download-button': { kind: 'feedback', height: 12 },
  'send-button': { kind: 'feedback', height: 14 },
  'refresh-button': { kind: 'feedback', height: 12 },
  'message-status': { kind: 'feedback', height: 12 },
  'notification-bell': { kind: 'tap', height: 14 },
  'reaction-picker': { kind: 'select', height: 16 },
  'share-button': { kind: 'tap', height: 16 },
  'mute-toggle': { kind: 'tap', height: 12 },
  'lock-toggle': { kind: 'tap', height: 14 },
  'poll-vote': { kind: 'select', height: 18 },
  'clap-button': { kind: 'tap', height: 14 },
  'password-reveal': { kind: 'tap', height: 12 },
  'task-check': { kind: 'select', height: 12 },
  'resend-button': { kind: 'feedback', height: 12 },
  'pin-button': { kind: 'tap', height: 16 },
  'back-to-top': { kind: 'feedback', height: 18 },
}
const filter = shallowRef('all')
const filters = computed(() => [
  { value: 'all', label: t('All') },
  { value: 'tap', label: t('Tap') },
  { value: 'select', label: t('Select') },
  { value: 'feedback', label: t('Feedback') },
])
</script>

<template>
  <section class="beui-interaction-gallery">
    <div class="beui-interaction-filters">
      <Tabs v-model="filter" :items="filters" variant="pill" :labels="{ list: t('Filter by interaction') }" />
    </div>
    <div class="beui-interaction-masonry">
      <!-- Filtered-out cards hide rather than unmount, so a card keeps what you did in it. -->
      <InteractionCard
        v-for="item in pages"
        :key="item.slug"
        :page="item"
        :height="CARDS[item.slug]?.height ?? 14"
        :hidden="filter !== 'all' && CARDS[item.slug]?.kind !== filter"
      />
    </div>
  </section>
</template>
