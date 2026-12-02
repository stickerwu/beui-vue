<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { Content, useData, useRoute } from 'vitepress'
import { catalogPath, findPage, localizePage, localizeSection, pages, sections, sidebarOrder } from './catalog'
import { useLocale } from './i18n'
import CategoryPage from './CategoryPage.vue'
import ComponentGuide from './ComponentGuide.vue'
import CopyPage from './CopyPage.vue'
import CreditLink from './CreditLink.vue'
import HomePage from './HomePage.vue'
import AgentGuidePage from './guides/AgentGuidePage.vue'
import MotionGuidePage from './guides/MotionGuidePage.vue'
import Icon from './Icon.vue'
import ResourcesAside from './ResourcesAside.vue'
import SiteSoundProvider from './SiteSoundProvider.vue'
import SiteFooter from './SiteFooter.vue'
import SiteHeader from './SiteHeader.vue'
import SiteSidebar from './SiteSidebar.vue'

const { frontmatter, page } = useData()
const route = useRoute()
const { isZh, t, href } = useLocale()
const locale = computed(() => (isZh.value ? 'zh' : 'en'))
const isHome = computed(() => frontmatter.value.layout === 'home')
// Galleries drop both sidebars so their content runs the full width, and end with the
// landing's footer (upstream FULL_WIDTH_PAGES in components/app/chrome/site-frame.tsx).
const isGallery = computed(() => ['micro-interactions', 'sounds'].includes(frontmatter.value.categoryPage))
const currentPage = computed(() => {
  const found = findPage(route.path)
  return found ? localizePage(found, locale.value) : undefined
})
const currentVariant = computed(() => currentPage.value?.entries.find(entry => entry.path !== entry.pagePath && entry.path === catalogPath(route.path)))
const currentSection = computed(() => {
  const section = sections.find(item => item.slug === currentPage.value?.category)
  return section ? localizeSection(section, locale.value) : undefined
})
// Previous/next stay inside the category, in the sidebar's order, like beui.dev's PagePager.
const pagerItems = computed(() => sidebarOrder(currentSection.value?.entries ?? []))
const currentIndex = computed(() => pagerItems.value.findIndex(item => item.path === currentPage.value?.path))
const previous = computed(() => currentIndex.value > 0 ? pagerItems.value[currentIndex.value - 1] : undefined)
const next = computed(() => currentIndex.value >= 0 ? pagerItems.value[currentIndex.value + 1] : undefined)
const updatedLabel = computed(() => currentPage.value?.updatedAt
  ? new Intl.DateTimeFormat(isZh.value ? 'zh-CN' : 'en-US', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(`${currentPage.value.updatedAt}T00:00:00Z`))
  : '')
const creditNames = computed(() => {
  const groups = currentPage.value?.creditGroups ?? []
  const parts = new Intl.ListFormat(isZh.value ? 'zh-CN' : 'en-US', { type: 'conjunction' }).formatToParts(groups.map(group => group.credit.name))
  let index = 0
  return parts.map(part => part.type === 'element' ? { text: part.value, group: groups[index++] } : { text: part.value, group: undefined })
})
const related = computed(() => (currentPage.value?.relatedSlugs ?? []).flatMap(slug => pages.filter(item => item.slug === slug)).map(item => localizePage(item, locale.value)))
const content = useTemplateRef<HTMLElement>('content')
const markdownPath = computed(() => frontmatter.value.componentMarkdown
  ? `${href(currentVariant.value?.path ?? currentPage.value?.path ?? catalogPath(route.path))}.md`
  : undefined)
const pageActions = computed(() => {
  const pageUrl = `https://beui.stickerwu.net${route.path}`
  const prompt = encodeURIComponent(`Help me use this beui-vue component in Vue 3 and Nuxt. Explain its API and provide Vue examples. ${pageUrl}`)
  return [
    { label: t('View Vue example'), href: `https://github.com/stickerwu/beui-vue/blob/main/vue/docs/examples/${currentVariant.value?.slug ?? currentPage.value?.entries[0]?.slug}.vue`, icon: 'code' },
    { label: t('Open in ChatGPT'), href: `https://chatgpt.com/?q=${prompt}`, icon: 'arrow-up-right' },
    { label: t('Open in Claude'), href: `https://claude.ai/new?q=${prompt}`, icon: 'arrow-up-right' },
  ]
})
const pageText = () => `# ${page.value.title}

${content.value?.innerText ?? ''}

${location.href}`
</script>

<template>
  <SiteSoundProvider>
  <a class="beui-skip-link" href="#main-content">{{ t('Skip to content') }}</a>
  <SiteHeader />
  <main v-if="isHome" id="main-content" tabindex="-1">
    <HomePage />
    <SiteFooter />
  </main>
  <main v-else-if="isGallery" id="main-content" class="beui-gallery-main" tabindex="-1">
    <CategoryPage :category="frontmatter.categoryPage" />
    <SiteFooter />
  </main>
  <div v-else class="beui-docs-layout">
    <SiteSidebar />
    <main id="main-content" class="beui-docs-main" tabindex="-1">
      <CategoryPage v-if="frontmatter.categoryPage" :category="frontmatter.categoryPage" />
      <article v-else-if="frontmatter.componentPage">
        <div class="beui-page-heading">
          <div class="beui-page-title">
            <div class="beui-page-title-row">
              <h1>{{ currentVariant?.title ?? currentPage?.title ?? page.title }}</h1>
              <span v-if="currentPage?.isNew" class="beui-new-badge beui-title-badge">{{ t('New') }}</span>
            </div>
            <!-- Upstream shows every component page's one-line summary under the title, muted. -->
            <p v-if="currentVariant" class="beui-page-summary">
              {{ isZh ? currentVariant.descriptionZh : currentVariant.description }}
            </p>
            <p v-else-if="currentPage?.summary" class="beui-page-summary">{{ currentPage.summary }}</p>
            <CreditLink v-if="currentPage?.credit" class="beui-page-credit" :credit="currentPage.credit" />
            <p v-else-if="!currentVariant && currentPage?.creditGroups.length" class="beui-credit-summary">
              <span class="beui-credit-faces" aria-hidden="true">
                <template v-for="group in currentPage.creditGroups.slice(0, 2)" :key="group.credit.url">
                  <img v-if="group.credit.avatar" :src="group.credit.avatar" alt="" width="20" height="20" class="beui-credit-avatar">
                </template>
              </span>
              <span>
                {{ t('Includes designs by') }}
                <template v-for="(part, index) in creditNames" :key="index">
                  <a v-if="part.group" :href="`#${part.group.examples[0]}`">{{ part.text }}</a>
                  <template v-else>{{ part.text }}</template>
                </template>
              </span>
            </p>
          </div>
          <div class="beui-page-tools">
            <CopyPage :key="page.relativePath" :text="pageText" :markdown-path="markdownPath" :actions="pageActions" />
            <!-- Upstream PagePagerButtons: hidden on phones, where the pager at the foot covers them. A group,
                 not a second nav: the pager at the foot is the landmark, so the two never share a name. -->
            <div v-if="!currentVariant && (previous || next)" class="beui-pager-buttons" role="group" :aria-label="t('Quick component navigation')">
              <a v-if="previous" :href="href(previous.path)" :aria-label="`${t('Previous')}: ${previous.title}`" :title="previous.title"><Icon name="arrow-left" :size="14" /></a>
              <span v-else class="beui-pager-button-empty" aria-hidden="true"><Icon name="arrow-left" :size="14" /></span>
              <a v-if="next" :href="href(next.path)" :aria-label="`${t('Next')}: ${next.title}`" :title="next.title"><Icon name="arrow-right" :size="14" /></a>
              <span v-else class="beui-pager-button-empty" aria-hidden="true"><Icon name="arrow-right" :size="14" /></span>
            </div>
          </div>
        </div>
        <nav class="beui-mobile-platform" :aria-label="t('Component platform')">
          <span aria-current="page">Vue</span>
          <a :href="`https://beui.dev${currentVariant?.path ?? currentPage?.path}`" target="_blank" rel="noopener noreferrer">React ↗</a>
        </nav>
        <div ref="content" class="beui-doc-content">
          <Content />
        </div>
        <ComponentGuide v-if="currentPage?.guide" :guide="currentPage.guide" />
        <a v-if="currentPage?.native" class="beui-native-link" :href="`https://beui.dev/react-native/${currentPage.slug}`" target="_blank" rel="noopener noreferrer">
          <Icon name="smartphone" class="beui-native-icon" />
          <span class="beui-native-copy"><span class="beui-native-title">{{ t('Also on React Native.') }}</span>{{ ' ' }}<span>{{ t(currentPage.native.description) }}</span></span>
          <Icon name="arrow-right" class="beui-native-arrow" />
          <span class="beui-sr-only">{{ t('(opens in a new tab)') }}</span>
        </a>
        <section v-if="related.length" class="beui-related" aria-labelledby="beui-related-title">
          <h2 id="beui-related-title">{{ t('Related components') }}</h2>
          <div class="beui-related-grid">
            <a v-for="item in related" :key="item.path" :href="href(item.path)" class="beui-related-card">
              <h3>{{ item.title }}</h3>
              <div><p>{{ item.description }}</p></div>
            </a>
          </div>
        </section>
        <p v-if="updatedLabel" class="beui-updated">{{ t('Updated') }} <time :datetime="currentPage?.updatedAt">{{ updatedLabel }}</time></p>
        <nav v-if="previous || next" class="beui-page-pager" :aria-label="t('Previous and next components')">
          <a v-if="previous" :href="href(previous.path)">
            <span class="beui-pager-label"><Icon name="arrow-left" :size="14" class="beui-pager-arrow" />{{ t('Previous') }}</span>
            <span class="beui-pager-title">{{ previous.title }}</span>
          </a>
          <span v-else class="beui-pager-spacer" aria-hidden="true" />
          <a v-if="next" class="beui-page-next" :href="href(next.path)">
            <span class="beui-pager-label">{{ t('Next') }}<Icon name="arrow-right" :size="14" class="beui-pager-arrow" /></span>
            <span class="beui-pager-title">{{ next.title }}</span>
          </a>
          <span v-else class="beui-pager-spacer" aria-hidden="true" />
        </nav>
      </article>
      <MotionGuidePage v-else-if="frontmatter.guidePage === 'motion'" />
      <AgentGuidePage v-else-if="frontmatter.guidePage === 'agents'" />
      <article v-else class="beui-prose">
        <nav class="beui-breadcrumb" :aria-label="t('Breadcrumb')"><a :href="href('/install')">{{ t('Documentation') }}</a></nav>
        <Content />
        <div v-if="page.isNotFound" class="beui-not-found">
          <h1>{{ t('Page not found') }}</h1>
          <a :href="href('/components/motion')">{{ t('Browse components') }} <Icon name="arrow-right" /></a>
        </div>
      </article>
      <SiteFooter compact />
    </main>
    <ResourcesAside />
  </div>
  </SiteSoundProvider>
</template>
