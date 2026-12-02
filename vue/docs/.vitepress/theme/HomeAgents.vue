<script setup lang="ts">
import CopyButton from './CopyButton.vue'
import Icon from './Icon.vue'
import { agentCode, MCP_URL } from './guides/agent-code'
import { useLocale } from './i18n'
import { llmsHref } from './site-chrome'

const { href, isZh, t } = useLocale()
const install = agentCode.shadcn.split('\n')[1]!
</script>

<template>
  <section class="home-container home-section home-agents" aria-labelledby="home-agents-title">
    <div class="home-section-heading">
      <div>
        <h2 id="home-agents-title" class="home-section-title">{{ t('Build with your coding agent') }}</h2>
        <p>{{ t('Give your agent the Vue component catalog, source files and install commands.') }}</p>
      </div>
      <a class="home-section-link" :href="href('/docs/ai-agents')">{{ t('Agent guide') }} <Icon name="arrow-right" /></a>
    </div>
    <div class="home-agents-grid">
      <article class="home-agent-card">
        <h3><a :href="`${href('/docs/ai-agents')}#mcp-server`"><Icon name="bot" /> {{ t('MCP server') }} <Icon name="arrow-up-right" :size="14" /></a></h3>
        <p>{{ t('Find components and look up their install commands from your editor.') }}</p>
        <div class="home-agent-command"><code>{{ MCP_URL }}</code><CopyButton :text="MCP_URL" aria-label="Copy MCP URL" /></div>
      </article>
      <article class="home-agent-card">
        <h3><a :href="`${href('/docs/ai-agents')}#agent-skill`"><Icon name="sparkles" /> {{ t('Agent skill') }} <Icon name="arrow-up-right" :size="14" /></a></h3>
        <p>{{ t('Teach your agent how to pick and install beui-vue components.') }}</p>
        <div class="home-agent-command"><code>{{ agentCode.skill }}</code><CopyButton :text="agentCode.skill" /></div>
      </article>
      <article class="home-agent-card">
        <h3><a :href="`${href('/docs/ai-agents')}#shadcn-flow`"><Icon name="code" /> shadcn-vue CLI <Icon name="arrow-up-right" :size="14" /></a></h3>
        <p>{{ t('Install Vue source into your project with one command.') }}</p>
        <div class="home-agent-command"><code>{{ install }}</code><CopyButton :text="install" /></div>
      </article>
      <article class="home-agent-card">
        <h3><a :href="llmsHref(isZh)"><Icon name="file" /> llms.txt <Icon name="arrow-up-right" :size="14" /></a></h3>
        <p>{{ t('Open the plain-text documentation index for your language.') }}</p>
        <a class="home-section-link" :href="href('/r/index.json')">{{ t('Registry index') }} <Icon name="arrow-right" /></a>
      </article>
    </div>
  </section>
</template>
