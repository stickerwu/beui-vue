<script setup lang="ts">
import { CommandPalette } from 'beui-vue'
import { computed, onMounted, shallowRef, useTemplateRef, watch } from 'vue'
import { useRoute, useRouter } from 'vitepress'
import { entries, localizePage, localizeSection, pages, sections } from './catalog'
import Icon from './Icon.vue'
import { useLocale } from './i18n'
import { siteResources } from './site-chrome'
import { matchSiteSearch } from './site-search-index'

const emit = defineEmits<{ opening: [] }>()
const { isZh, t, href } = useLocale()
const route = useRoute()
const router = useRouter()
const open = shallowRef(false)
const trigger = useTemplateRef<HTMLButtonElement>('trigger')
const shortcutLabel = shallowRef('Ctrl K')
const query = shallowRef('')
const sourceItems = computed(() => {
  const locale = isZh.value ? 'zh' : 'en'
  const categories = new Map(sections.map(section => [section.slug, localizeSection(section, locale).name]))
  return [
    ...siteResources.map(item => ({ id: item.path, label: t(item.label), group: t('Guides'), description: t(item.description), keywords: [item.label, item.description] })),
    ...pages.map(page => {
      const copy = localizePage(page, locale)
      return { id: page.path, label: copy.title, group: categories.get(page.category), description: copy.description, keywords: [page.slug, page.title, page.description] }
    }),
    ...entries.filter(entry => entry.path !== entry.pagePath || entry.fragment).map(entry => ({
      id: entry.path + entry.fragment, label: t(entry.title), group: categories.get(entry.category),
      description: locale === 'zh' ? entry.descriptionZh ?? entry.description : entry.description, keywords: [entry.slug, entry.title],
    })),
  ]
})
const items = computed(() => matchSiteSearch(sourceItems.value, query.value))

function setOpen(value: boolean) {
  if (!value || !open.value) query.value = ''
  if (value && !open.value) {
    emit('opening')
    if (document.activeElement === document.body) trigger.value?.focus({ preventScroll: true })
  }
  open.value = value
}

watch(() => route.path, () => { open.value = false })
onMounted(() => {
  shortcutLabel.value = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'
})
</script>

<template>
  <button ref="trigger" type="button" class="beui-search-trigger" :aria-label="t('Search components')"
    aria-haspopup="dialog" :aria-expanded="open" aria-keyshortcuts="Control+K Meta+K" @click="setOpen(true)">
    <Icon name="search" :size="16" />
    <span>{{ t('Search') }}</span>
    <kbd aria-hidden="true">{{ shortcutLabel }}</kbd>
  </button>
  <CommandPalette :open="open" no-trigger recent="beui-vue-site-search-recent" :items="items" :placeholder="t('Search components…')"
    :labels="{
      dialog: t('Search components'), list: t('Search results'), close: t('Close search'), empty: t('No results found.'),
      navigate: t('to navigate'), select: t('to open'), dismiss: t('to close'), recent: t('Recent searches'), clearRecent: t('Clear recent searches'),
    }"
    @update:open="setOpen" @query-change="query = $event" @select="router.go(href($event.id))" />
</template>
