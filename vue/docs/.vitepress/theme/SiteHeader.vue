<script setup lang="ts">
import { MuteToggle } from 'beui-vue'
import { computed, nextTick, onBeforeUnmount, onMounted, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { useData, useRoute, withBase } from 'vitepress'
import { useScrollLock } from '../../../packages/ui/src/core/scroll-lock'
import { localizeSection, sections, stripLocale } from './catalog'
import BrandMark from './BrandMark.vue'
import Icon from './Icon.vue'
import SiteNavGroup from './SiteNavGroup.vue'
import SiteSearch from './SiteSearch.vue'
import SiteSidebar from './SiteSidebar.vue'
import SiteThemeControl from './SiteThemeControl.vue'
import { useLocale } from './i18n'
import { repository, siteResources, useSiteSound } from './site-chrome'
import { THEME_URL_CHANGE } from './themes/share-url'

const route = useRoute()
const { frontmatter } = useData()
const { isZh, t, href } = useLocale()
const { enabled, setEnabled } = useSiteSound()
const menuDialog = useTemplateRef<HTMLDialogElement>('menuDialog')
const menuTrigger = useTemplateRef<HTMLButtonElement>('menuTrigger')
const menuId = useId()
const menuOpen = shallowRef(false)
const desktopGroup = shallowRef<'components' | 'resources' | null>(null)
function setDesktopGroup(group: NonNullable<typeof desktopGroup.value>, open: boolean) {
  if (open) desktopGroup.value = group
  else if (desktopGroup.value === group) desktopGroup.value = null
}
const scrolled = shallowRef(false)
const normalizedPath = computed(() => stripLocale(route.path).replace(/\.html$/, '').replace(/\/$/, '') || '/')
const showSidebar = computed(() => frontmatter.value.layout !== 'home' && !['micro-interactions', 'sounds'].includes(frontmatter.value.categoryPage))
const navItems = computed(() => ['motion', 'blocks', 'agents', 'charts', 'micro-interactions', 'sounds', 'casino'].flatMap((slug) => {
  const section = sections.find(item => item.slug === slug)
  if (!section) return []
  const { name, path } = localizeSection(section, isZh.value ? 'zh' : 'en')
  return [{ slug, label: slug === 'micro-interactions' ? t('Interactions') : name, path }]
}))
const componentLinks = computed(() => navItems.value.filter(item => ['motion', 'blocks', 'agents', 'casino'].includes(item.slug)))
const galleryLinks = computed(() => navItems.value.filter(item => !componentLinks.value.includes(item)))
const resourceLinks = computed(() => [
  ...siteResources.map(item => ({ ...item, label: t(item.path === '/docs/ai-agents' ? 'Agent guide' : item.label) })),
  { label: 'beUI Icons ↗', path: 'https://icons.beui.dev/' },
])
const routeSuffix = shallowRef('')
const localeOptions = computed(() => {
  const path = normalizedPath.value
  return [
    { label: '简体中文', lang: 'zh-CN', current: isZh.value, path: withBase(path) },
    { label: 'English', lang: 'en', current: !isZh.value, path: withBase(path === '/' ? '/en/' : `/en${path}`) },
  ]
})
const alternateLocale = computed(() => localeOptions.value.find(option => !option.current)!)
const locationSuffix = () => window.location.search + window.location.hash
const syncLocaleLinks = () => { routeSuffix.value = locationSuffix() }
// Older browsers don't emit an event for replaceState. Refresh the real href before
// VitePress handles a click (including keyboard activation) or the browser opens a link menu.
function refreshLocaleHref(event: Event, path: string) {
  const link = event.currentTarget as HTMLAnchorElement
  link.setAttribute('href', path + locationSuffix())
  syncLocaleLinks()
}
let navigation: EventTarget | undefined

function within(path: string) {
  return normalizedPath.value === path || normalizedPath.value.startsWith(`${path}/`)
}

useScrollLock(menuOpen, { fixed: true })

async function openMenu() {
  if (menuOpen.value) return
  menuOpen.value = true
  await nextTick()
  if (!menuOpen.value || !menuDialog.value) return
  menuTrigger.value?.focus({ preventScroll: true })
  menuDialog.value.showModal()
}

function closeMenu() {
  menuDialog.value?.close()
  menuOpen.value = false
}

// Safari versions without closedby still dismiss only a gesture that started on the backdrop.
let backdropPress: number | undefined
function onPointerDown(event: PointerEvent) {
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    backdropPress = event.target === menuDialog.value ? event.pointerId : undefined
  }
}
function onPointerUp(event: PointerEvent) {
  if (backdropPress === event.pointerId && event.target === menuDialog.value) closeMenu()
  backdropPress = undefined
}

function updateScroll() {
  scrolled.value = window.scrollY > 8
}

let desktop: MediaQueryList | undefined
function closeOnDesktop() {
  if (desktop?.matches) closeMenu()
  else desktopGroup.value = null
}

watch(() => route.path, () => {
  closeMenu()
  syncLocaleLinks()
})
onMounted(() => {
  navigation = (window as Window & { navigation?: EventTarget }).navigation
  navigation?.addEventListener('currententrychange', syncLocaleLinks)
  window.addEventListener(THEME_URL_CHANGE, syncLocaleLinks)
  window.addEventListener('hashchange', syncLocaleLinks)
  window.addEventListener('popstate', syncLocaleLinks)
  syncLocaleLinks()
  desktop = window.matchMedia('(min-width: 960px)')
  desktop.addEventListener('change', closeOnDesktop)
  updateScroll()
  window.addEventListener('scroll', updateScroll, { passive: true })
})
onBeforeUnmount(() => {
  navigation?.removeEventListener('currententrychange', syncLocaleLinks)
  window.removeEventListener(THEME_URL_CHANGE, syncLocaleLinks)
  window.removeEventListener('hashchange', syncLocaleLinks)
  window.removeEventListener('popstate', syncLocaleLinks)
  desktop?.removeEventListener('change', closeOnDesktop)
  window.removeEventListener('scroll', updateScroll)
  closeMenu()
})
</script>

<template>
  <aside class="beui-announcement" :aria-label="t('beui-vue announcement')">
    <p>{{ t('beUI, now in') }} <strong>Vue 3</strong><span class="beui-announcement-more">{{ t('. An independent port of the original beUI components.') }}</span></p>
    <a :href="repository" class="beui-announcement-cta" target="_blank" rel="noopener noreferrer">
      {{ t('View source') }} <Icon name="arrow-right" :size="12" />
    </a>
  </aside>
  <header class="beui-site-header" :class="{ 'is-scrolled': scrolled }">
    <div class="beui-header-inner">
      <div class="beui-header-start">
        <button ref="menuTrigger" type="button" class="beui-menu-trigger" :aria-label="t('Open navigation')"
          aria-haspopup="dialog" :aria-expanded="menuOpen" :aria-controls="menuId" @click="openMenu">
          <Icon name="menu" :size="20" />
        </button>
        <a :href="href('/')" class="beui-header-brand">
          <BrandMark :size="24" />
          <span>beui-vue</span>
        </a>
        <nav class="beui-header-nav" :aria-label="t('Main navigation')">
          <SiteNavGroup :label="t('Components')" :links="componentLinks" :current-path="normalizedPath"
            :open="desktopGroup === 'components'" :another-open="desktopGroup === 'resources'" @update:open="setDesktopGroup('components', $event)" />
          <a v-for="item in galleryLinks" :key="item.path" :href="href(item.path)"
            :class="{ 'is-active': within(item.path) }" :aria-current="normalizedPath === item.path ? 'page' : undefined">{{ item.label }}</a>
          <SiteNavGroup :label="t('Resources')" :links="resourceLinks" :current-path="normalizedPath"
            :open="desktopGroup === 'resources'" :another-open="desktopGroup === 'components'" @update:open="setDesktopGroup('resources', $event)" />
        </nav>
      </div>
      <div class="beui-header-actions">
        <SiteSearch @opening="closeMenu" />
        <MuteToggle class="beui-header-icon beui-header-mute" :muted="!enabled" :labels="{ mute: t('Mute site sounds') }"
          :title="enabled ? t('Mute site sounds') : t('Unmute site sounds')" @update:muted="setEnabled(!$event)" />
        <SiteThemeControl />
        <a :href="repository" class="beui-header-icon beui-github-link" target="_blank" rel="noopener noreferrer" aria-label="beui-vue on GitHub">
          <Icon name="github" :size="16" />
        </a>
        <a class="beui-locale-link beui-header-locale" :href="alternateLocale.path + routeSuffix" :hreflang="alternateLocale.lang" :lang="alternateLocale.lang"
          @click="refreshLocaleHref($event, alternateLocale.path)" @auxclick="refreshLocaleHref($event, alternateLocale.path)" @contextmenu="refreshLocaleHref($event, alternateLocale.path)">
          {{ alternateLocale.label }}
        </a>
      </div>
    </div>
  </header>
  <dialog :id="menuId" ref="menuDialog" class="beui-mobile-dialog" :aria-labelledby="`${menuId}-title`"
    closedby="any" @close="menuOpen = Boolean(menuDialog?.open)" @pointerdown="onPointerDown" @pointerup="onPointerUp"
    @pointercancel="backdropPress = undefined">
    <div v-if="menuOpen" class="beui-mobile-panel">
      <div class="beui-mobile-heading">
        <h2 :id="`${menuId}-title`">{{ t('Menu') }}</h2>
        <button type="button" autofocus class="beui-header-icon" :aria-label="t('Close navigation')" @click="closeMenu">
          <Icon name="close" :size="18" />
        </button>
      </div>
      <div class="beui-mobile-content">
        <nav class="beui-mobile-links" :aria-label="t('Main navigation')">
          <a v-for="item in [...navItems, ...resourceLinks]" :key="item.path" :href="href(item.path)"
            :class="{ 'is-active': within(item.path) }" :aria-current="normalizedPath === item.path ? 'page' : undefined"
            @click="closeMenu">{{ item.label }}</a>
        </nav>
        <nav class="beui-mobile-locales" :aria-label="t('Language')">
          <a v-for="option in localeOptions" :key="option.lang" class="beui-locale-link" :href="option.path + routeSuffix"
            :hreflang="option.lang" :lang="option.lang" :aria-current="option.current ? 'true' : undefined"
            @click="refreshLocaleHref($event, option.path); closeMenu()"
            @auxclick="refreshLocaleHref($event, option.path)" @contextmenu="refreshLocaleHref($event, option.path)">{{ option.label }}</a>
        </nav>
        <SiteSidebar v-if="showSidebar" mobile @navigate="closeMenu" />
      </div>
    </div>
  </dialog>
</template>
