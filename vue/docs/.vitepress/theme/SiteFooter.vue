<script setup lang="ts">
import { computed } from 'vue'
import { localizeSection, sections } from './catalog'
import { useLocale } from './i18n'
import BrandMark from './BrandMark.vue'
import Icon from './Icon.vue'
import { llmsHref, repository, siteResources } from './site-chrome'

const { compact = false } = defineProps<{ compact?: boolean }>()
const { isZh, t, href } = useLocale()
const columns = computed(() => [
  {
    title: t('Components'),
    links: sections.map(section => ({
      label: localizeSection(section, isZh.value ? 'zh' : 'en').name,
      url: href(section.path),
    })),
  },
  {
    title: t('Resources'),
    links: siteResources.filter(item => item.path !== '/docs/ai-agents').map(item => ({ label: t(item.label), url: href(item.path) })),
  },
  {
    title: t('For coding agents'),
    links: [
      { label: t('Agent guide'), url: href('/docs/ai-agents') },
      { label: t('MCP server'), url: `${href('/docs/ai-agents')}#mcp-server` },
      { label: t('Agent skill'), url: `${href('/docs/ai-agents')}#agent-skill` },
      { label: 'llms.txt', url: llmsHref(isZh.value) },
      { label: t('Registry index'), url: href('/r/index.json') },
    ],
  },
])
</script>

<template>
  <footer v-if="compact" class="beui-docs-footer">
    <a class="beui-docs-footer-brand" :href="href('/')"><BrandMark :size="20" /><span>beui-vue</span><span class="beui-docs-footer-tagline">{{ t('Motion components for Vue 3') }}</span></a>
    <nav :aria-label="t('Footer')">
      <a :href="repository" target="_blank" rel="noopener noreferrer">GitHub</a>
      <a :href="href('/install')">{{ t('Guide') }}</a>
      <a :href="href('/docs/ai-agents')">{{ t('For coding agents') }}</a>
      <a :href="llmsHref(isZh)">llms.txt</a>
      <a href="https://beui.dev" target="_blank" rel="noopener noreferrer">beUI <Icon name="arrow-up-right" :size="12" /></a>
    </nav>
  </footer>
  <footer v-else class="beui-site-footer">
    <div class="beui-footer-grid">
      <div class="beui-footer-brand-column">
        <a class="beui-footer-brand" :href="href('/')"><BrandMark :size="30" /><span>beui-vue</span></a>
        <p>{{ t('Animated components for Vue 3. Copy the source and make them yours.') }}</p>
        <p>{{ t('Vue port by') }} <a href="https://github.com/stickerwu" target="_blank" rel="noopener noreferrer">stickerwu</a>.<br />{{ t('Original beUI by') }} <a href="https://github.com/starc007" target="_blank" rel="noopener noreferrer">Saurabh</a>.</p>
        <a class="beui-footer-social" :href="repository" target="_blank" rel="noopener noreferrer" aria-label="beui-vue on GitHub"><Icon name="github" :size="16" /></a>
      </div>
      <nav v-for="column in columns" :key="column.title" :aria-label="column.title">
        <p class="beui-footer-label">{{ column.title }}</p>
        <ul><li v-for="link in column.links" :key="link.url"><a :href="link.url">{{ link.label }}</a></li></ul>
      </nav>
      <div class="beui-footer-bottom">
        <p>© 2026 beui-vue</p>
        <a :href="`${repository}/blob/main/LICENSE`" target="_blank" rel="noopener noreferrer">{{ t('MIT License') }}</a>
        <span>{{ t('An independent Vue port of') }} <a href="https://beui.dev" target="_blank" rel="noopener noreferrer">beUI <Icon name="arrow-up-right" :size="12" /></a></span>
      </div>
    </div>
  </footer>
</template>
