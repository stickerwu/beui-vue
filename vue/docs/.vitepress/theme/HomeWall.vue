<script setup lang="ts">
import { Tabs, TabsList, TabsTrigger, easeOut, useReducedMotion } from 'beui-vue'
import { AnimatePresence, motion } from 'motion-v'
import { computed, nextTick, shallowRef, useTemplateRef } from 'vue'
import { SOUND_ITEMS } from '../../examples/sound-list'
import { localizePage, pages } from './catalog'
import { selectWallTiles, type Interaction } from './home-wall-picks'
import HomeSoundSample from './HomeSoundSample.vue'
import HomeWallDemo from './HomeWallDemo.vue'
import Icon from './Icon.vue'
import { useLocale } from './i18n'

const filters = [
  { id: 'all', label: 'All' },
  { id: 'hover', label: 'Hover' },
  { id: 'press', label: 'Press' },
  { id: 'drag', label: 'Drag' },
  { id: 'type', label: 'Typing' },
  { id: 'loading', label: 'Loading' },
  { id: 'sound', label: 'Sound' },
] as const

type Filter = 'all' | Interaction
const soundsBySlug = new Map(SOUND_ITEMS.map(item => [item.slug, item.sounds]))
const wallPicks = selectWallTiles(pages)
const { t, href, isZh } = useLocale()
const filter = shallowRef<Filter>('all')
const reduce = useReducedMotion()
const grid = useTemplateRef<HTMLElement>('grid')
// Tiles reflow on a short tween, not a spring, so a filter change settles without wobble.
const REFLOW = { duration: 0.22, ease: easeOut } as const
// motion-v's layout snapshots a tile in its own update, after the grid has already
// reflowed, so a filter change would snap the kept tiles. A FLIP on the tile inside
// the grid item keeps its old visual position and animates it to the new one.
const REFLOW_CSS = `transform 220ms cubic-bezier(${easeOut.join(', ')})`
let filterRequest = 0
let flipToken = 0
async function selectFilter(choice: Filter) {
  if (choice === filter.value) return
  if (reduce.value) { filter.value = choice; return }
  const request = ++filterRequest
  const before = new Map<string, DOMRect>()
  grid.value?.querySelectorAll<HTMLElement>('.home-wall-item').forEach((item) => {
    const key = item.dataset.key
    const article = item.querySelector<HTMLElement>('.home-wall-tile')
    // The article can be mid-FLIP; capture what the viewer actually sees.
    if (key && article) before.set(key, article.getBoundingClientRect())
  })
  filter.value = choice
  await nextTick()
  if (request !== filterRequest) return
  const kept = new Set(visibleTiles.value.map(tile => tile.key))
  const moving: HTMLElement[] = []
  grid.value?.querySelectorAll<HTMLElement>('.home-wall-item').forEach((item) => {
    const key = item.dataset.key
    const old = key ? before.get(key) : undefined
    if (!key || !old || !kept.has(key)) return
    const article = item.querySelector<HTMLElement>('.home-wall-tile')
    if (!article) return
    const next = item.getBoundingClientRect()
    // `old` is the visual position, `next` the new layout position: the delta
    // holds the card where it was until the tween runs.
    const dx = old.left - next.left
    const dy = old.top - next.top
    if (!dx && !dy) return
    article.style.transition = 'none'
    article.style.transform = `translate(${dx}px, ${dy}px)`
    moving.push(article)
  })
  if (!moving.length) return
  // Commit the inverted positions, then animate them back to zero.
  void grid.value?.offsetWidth
  for (const article of moving) {
    const token = String(++flipToken)
    article.dataset.flip = token
    article.style.transition = REFLOW_CSS
    article.style.transform = ''
    // Descendant transitions (the fitted preview stage) bubble; only this tile's
    // own transform transition ends the FLIP.
    const done = (event: TransitionEvent) => {
      if (event.target !== article || event.propertyName !== 'transform') return
      article.removeEventListener('transitionend', done)
      if (article.dataset.flip !== token) return
      article.style.transition = ''
      delete article.dataset.flip
    }
    article.addEventListener('transitionend', done)
  }
}
const tiles = computed(() => wallPicks.map(tile => {
  const localized = localizePage(tile.page, isZh.value ? 'zh' : 'en')
  return { ...tile, title: tile.title ? t(tile.title) : localized.title, sounds: soundsBySlug.get(tile.page.slug) }
}))
const visibleTiles = computed(() => tiles.value.filter(tile => filter.value === 'all' || tile.tags.includes(filter.value)))
function onFilterValue(value: string) {
  void selectFilter(value as Filter)
}
</script>

<template>
  <section class="home-container home-section home-wall" aria-labelledby="home-wall-title">
    <!-- Upstream SectionHeading: a short lead, its continuation muted, and the action on the right. -->
    <div class="home-section-heading home-wall-heading">
      <h2 id="home-wall-title" class="home-section-title home-two-tone">
        <span>{{ t('Play with it.') }}</span>{{ ' ' }}<span class="home-title-muted">{{ t('Every tile is the real component, running live.') }}</span>
      </h2>
      <a class="home-button home-button-outline" :href="href('/components/motion')">{{ t('Browse all components') }} <Icon name="arrow-right" /></a>
    </div>
    <Tabs :model-value="filter" variant="pill" :labels="{ list: t('Filter previews by interaction') }" @update:model-value="onFilterValue">
      <TabsList>
        <TabsTrigger v-for="choice in filters" :key="choice.id" :value="choice.id">
          {{ choice.id === 'type' && !isZh ? 'Type' : t(choice.label) }}
        </TabsTrigger>
      </TabsList>
    </Tabs>
    <div ref="grid" class="home-wall-grid">
      <!-- Upstream LiveWall: a dense 3/2/1-column grid of 120px rows; each tile spans 2 or 3 rows.
           Filter changes reflow the kept tiles on a short tween instead of swapping panels. -->
      <AnimatePresence :initial="false" mode="popLayout">
        <motion.div v-for="tile in visibleTiles" :key="tile.key" class="home-wall-item" :data-key="tile.key"
          :class="`home-wall-rows-${tile.rows}`" :initial="{ opacity: 0 }" :animate="{ opacity: 1 }"
          :exit="{ opacity: 0, transition: { duration: 0.15, ease: easeOut } }" :transition="REFLOW">
          <article class="home-wall-tile" :data-preview="tile.demo.slug">
            <span v-if="tile.recent" class="beui-new-badge home-wall-new">{{ t('New') }}</span>
            <HomeWallDemo :demo="tile.sounds ? undefined : tile.demo" :small="tile.small">
              <HomeSoundSample v-if="tile.sounds" :sounds="tile.sounds" :name="tile.title" />
            </HomeWallDemo>
            <a class="home-wall-link" :href="href(tile.path)" :aria-label="`${t('View')} ${tile.title}`">
              <span>{{ tile.title }}</span>
            </a>
          </article>
        </motion.div>
      </AnimatePresence>
    </div>
  </section>
</template>
