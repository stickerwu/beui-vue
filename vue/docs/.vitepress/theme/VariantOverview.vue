<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, shallowRef } from 'vue'
import { useRouter } from 'vitepress'
import { findPage, pages, type CatalogPage } from './catalog'
import PreviewTile from './PreviewTile.vue'

/**
 * A split page's overview (upstream component-page.tsx with VariantCard): one card per
 * variant in a two-column grid, each a live preview linking to the variant's own page.
 * The `#<variant>` and `#<variant>-preview|install|api-reference` fragments of the old single
 * page now live on the variant's page. With JavaScript the overview follows them there; without
 * it they stay as links, removed from the Tab order and clear of the card title.
 */
const props = defineProps<{
  variants: { id: string; slug: string; title: string; path: string; description: string }[]
  labels: { variants: string; preview: string; install: string; api: string }
}>()

const router = useRouter()
const search = shallowRef('')
const legacyLinks = computed(() => [
  ['preview', props.labels.preview],
  ['install', props.labels.install],
  ['api-reference', props.labels.api],
] as const)

// Replace the overview's history entry, so Back skips the page that only redirected.
function followLegacyFragment() {
  let id: string
  try { id = decodeURIComponent(location.hash.slice(1)) } catch { return }
  const variant = id && props.variants.find(item => id === item.id || legacyLinks.value.some(([suffix]) => id === `${item.id}-${suffix}`))
  if (!variant) return
  const href = `${variant.path}${location.search}#${id}`
  history.replaceState({}, '', href)
  void router.go(href)
}

onMounted(() => {
  search.value = location.search
  followLegacyFragment()
  window.addEventListener('hashchange', followLegacyFragment)
})
onBeforeUnmount(() => window.removeEventListener('hashchange', followLegacyFragment))

const cards = computed(() => props.variants.map((variant) => {
  const parent = pages.find(page => page.entries.some(entry => entry.slug === variant.slug)) ?? findPage(variant.path)
  const entry = parent?.entries.find(item => item.slug === variant.slug)
  const page: CatalogPage | undefined = parent && entry
    ? { ...parent, title: variant.title, path: entry.path, isNew: false, tile: { slug: variant.slug, variant: null } }
    : undefined
  return { variant, page }
}))
</script>

<template>
  <section class="beui-variant-overview" aria-labelledby="variants-heading">
    <h2 id="variants-heading" class="beui-sr-only">{{ labels.variants }}</h2>
    <ul class="beui-variant-grid">
      <li v-for="{ variant, page } in cards" :key="variant.id" class="beui-variant-card">
        <PreviewTile v-if="page" :page="page" :link-id="variant.id" :link-href="`${variant.path}${search}#${variant.id}`" detailed />
        <a v-else :id="variant.id" :href="`${variant.path}${search}#${variant.id}`">{{ variant.title }}</a>
        <ul class="beui-variant-links">
          <li v-for="[suffix, label] in legacyLinks" :key="suffix">
            <a :id="`${variant.id}-${suffix}`" :href="`${variant.path}${search}#${variant.id}-${suffix}`" :tabindex="-1">{{ variant.title }}: {{ label }}</a>
          </li>
        </ul>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.beui-variant-overview { margin-top: 48px; }
.beui-variant-grid, .beui-variant-links {
  margin: 0;
  padding: 0;
  list-style: none;
}
/* Upstream: `grid gap-4 sm:grid-cols-2`, every card h-72. */
.beui-variant-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
}
@media (min-width: 640px) {
  .beui-variant-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
.beui-variant-card { position: relative; min-width: 0; }
.beui-variant-card :deep(.home-preview-tile) { height: 288px; }
.beui-variant-card a { scroll-margin-top: 5rem; }
/* Keep legacy links in the DOM without letting them enter normal keyboard navigation. */
.beui-variant-links { position: absolute; inset: 0; pointer-events: none; }
.beui-variant-links li { position: absolute; inset: 0; }
.beui-variant-anchor { position: absolute; top: 0; left: 0; width: 1px; height: 1px; }
.beui-variant-links a {
  position: absolute;
  top: 0;
  left: 0;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
</style>
