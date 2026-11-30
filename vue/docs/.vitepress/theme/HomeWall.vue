<script setup lang="ts">
import { Crash, DownloadButton, LikeButton, MagneticButton, OTPInput, Plinko, RangeSlider, StarRating, WheelPicker } from 'beui-vue'
import { computed, shallowRef } from 'vue'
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
const hours = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, '0'))
const { t, href, isZh } = useLocale()
const filter = shallowRef<Filter>('all')
const magneticPressed = shallowRef(false)
// Keep small input values when a tile's offscreen preview unmounts.
const liked = shallowRef(false)
const gain = shallowRef(36)
const passcode = shallowRef('')
const rating = shallowRef(3)
const crashSound = shallowRef(true)
const plinkoSound = shallowRef(true)
const hour = shallowRef('08')

const tiles = computed(() => wallPicks.map(tile => {
  const localized = localizePage(tile.page, isZh.value ? 'zh' : 'en')
  return { ...tile, title: tile.title ? t(tile.title) : localized.title, sounds: soundsBySlug.get(tile.page.slug) }
}))
const visibleTiles = computed(() => tiles.value.filter(tile => filter.value === 'all' || tile.tags.includes(filter.value)))
</script>

<template>
  <section class="home-container home-section home-wall" aria-labelledby="home-wall-title">
    <div class="home-section-heading">
      <h2 id="home-wall-title" class="home-section-title">{{ t('Try the components') }}</h2>
      <a class="home-section-link" :href="href('/catalog')">{{ t('All components') }} <Icon name="arrow-right" /></a>
    </div>
    <div class="home-wall-filters" role="group" :aria-label="t('Filter previews by interaction')">
      <button v-for="choice in filters" :key="choice.id" type="button" :aria-pressed="filter === choice.id" @click="filter = choice.id">
        {{ t(choice.label) }}
      </button>
    </div>
    <div class="home-wall-grid">
      <article v-for="tile in visibleTiles" :key="tile.key" class="home-wall-tile"
        :class="{ 'home-wall-wide': tile.wide }" :data-sample="tile.sounds ? 'sound' : tile.sample" :data-preview="tile.demo.slug">
        <div class="home-wall-stage" :class="{ 'home-wall-stage-tall': !tile.sample && !tile.sounds }">
          <HomeWallDemo :demo="!tile.sounds && !tile.sample ? tile.demo : undefined">
          <HomeSoundSample v-if="tile.sounds" :sounds="tile.sounds" :name="tile.title" />
          <MagneticButton v-else-if="tile.sample === 'magnetic'" :variant="magneticPressed ? 'primary' : 'outline'" size="lg"
            :aria-pressed="magneticPressed" @click="magneticPressed = !magneticPressed">{{ t('Magnetic Button') }}</MagneticButton>
          <LikeButton v-else-if="tile.sample === 'like'" v-model:liked="liked" sound :count="24" :labels="{ like: t('Like') }" />
          <RangeSlider v-else-if="tile.sample === 'drag'" v-model="gain" sound variant="wave" :aria-label="t('Wave slider')" />
          <OTPInput v-else-if="tile.sample === 'otp'" v-model="passcode" :length="4" :aria-label="t('Demo passcode')"
            :labels="{
              progress: t('{entered} of {total} digits entered.'), entered: t('{digit}. {progress}'),
              deleted: t('Deleted. {progress}'), position: t('{slot}, digit {position} of {total}.'),
              filled: t('Filled'), empty: t('Empty'),
            }" />
          <DownloadButton v-else-if="tile.sample === 'download'" sound :labels="{
            download: t('Download'), downloading: t('Downloading'), downloaded: t('Downloaded'), progress: t('Download progress'),
          }" />
          <StarRating v-else-if="tile.sample === 'rating'" v-model="rating" sound :labels="{ rating: t('Rating'), star: t('{value} of {max} stars') }" />
          <Crash v-else-if="tile.sample === 'crash'" v-model:sound="crashSound" />
          <WheelPicker v-else-if="tile.sample === 'wheel'" v-model="hour" :options="hours" :visible-count="5" :item-height="30" :aria-label="t('Hour')" sound />
          <Plinko v-else-if="tile.sample === 'plinko'" :rows="8" :max-balls="3" :drop-label="t('Drop ball')" v-model:sound="plinkoSound" />
          </HomeWallDemo>
        </div>
        <h3><a :href="href(tile.path)">{{ tile.title }} <Icon name="arrow-up-right" :size="14" /></a></h3>
      </article>
    </div>
  </section>
</template>
