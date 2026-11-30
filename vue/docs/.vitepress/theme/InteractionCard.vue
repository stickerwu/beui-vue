<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, provide, shallowRef, useTemplateRef, type Component } from 'vue'
import { AnimatePresence, motion } from 'motion-v'
import { Tooltip, easeOut, useReducedMotion } from 'beui-vue'
import { autoplayKey } from '../../examples/use-autoplay'
import type { CatalogPage } from './catalog'
import { useLocale } from './i18n'

// One card of upstream's InteractionGallery (components/app/docs/interaction-gallery.tsx):
// the live preview, a name pill that opens its page, and a play button for the demo loop.
/** `height` is the card's height in rem, as upstream's masonry sets per card. */
const { page, hidden = false, height = 14 } = defineProps<{ page: CatalogPage; hidden?: boolean; height?: number }>()
const { t, href } = useLocale()
const reduce = useReducedMotion()
const modules = import.meta.glob<{ default: Component }>('../../examples/*.vue')
const card = useTemplateRef<HTMLElement>('card')
const inView = shallowRef(false)
// Cards start still; the play button runs the preview's demo loop.
const playing = shallowRef(false)
provide(autoplayKey, playing)
let observer: IntersectionObserver | undefined

const preview = computed(() => {
  const load = modules[`../../examples/${page.entries[0]?.slug}.vue`]
  return load ? defineAsyncComponent(async () => (await load()).default) : undefined
})
const playLabel = computed(() => t(playing.value ? 'Pause {name}' : 'Play {name}').replace('{name}', page.title))

onMounted(() => {
  if (!card.value || typeof IntersectionObserver === 'undefined') {
    inView.value = true
    return
  }
  observer = new IntersectionObserver(([entry]) => {
    if (!entry?.isIntersecting) return
    inView.value = true
    observer?.disconnect()
  }, { rootMargin: '200px' })
  observer.observe(card.value)
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <article ref="card" class="beui-interaction-card" :style="{ height: `${height}rem` }" :hidden="hidden">
    <component :is="preview" v-if="inView && preview" />
    <div class="beui-interaction-controls">
      <a class="beui-interaction-name" :href="href(page.path)" :aria-label="t('Open {name}').replace('{name}', page.title)">{{ page.title }}</a>
      <!-- No demo loop with reduced motion, so no button for it. -->
      <Tooltip v-if="!reduce" :content="playLabel" side="top">
        <button type="button" class="beui-interaction-play" :data-playing="playing || undefined" :aria-label="playLabel" :aria-pressed="playing" @click="playing = !playing">
          <AnimatePresence :initial="false" mode="popLayout">
            <motion.span
              :key="playing ? 'pause' : 'play'"
              class="beui-interaction-glyph"
              :initial="{ opacity: 0, scale: 0.6 }"
              :animate="{ opacity: 1, scale: 1 }"
              :exit="{ opacity: 0, scale: 0.6 }"
              :transition="{ duration: 0.16, ease: easeOut }"
            >
              <svg v-if="playing" viewBox="0 0 24 24" aria-hidden="true"><rect x="14" y="3" width="5" height="18" rx="1" /><rect x="5" y="3" width="5" height="18" rx="1" /></svg>
              <svg v-else viewBox="0 0 24 24" aria-hidden="true" class="is-play"><path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z" /></svg>
            </motion.span>
          </AnimatePresence>
        </button>
      </Tooltip>
    </div>
  </article>
</template>
