import { defineConfig, type HeadConfig } from 'vitepress'
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { siteURL as site, componentRoutes, readComponentPages } from '../../scripts/routes.mjs'
import { lastModified, llmsFull, socialImage, structuredData } from './seo'

const base = '/'
const repository = 'https://github.com/stickerwu/beui-vue'

const shared = {
  base,
  cleanUrls: true,
  appearance: 'dark' as const,
  sitemap: {
    hostname: site,
    transformItems: (items: { url: string; lastmod?: string }[]) => items.map(item => {
      const path = item.url.replace(/^https?:\/\/[^/]+\//, '').replace(/^en(\/|$)/, '').replace(/\/$/, '')
      const lastmod = lastModified(path)
      return lastmod ? { ...item, lastmod } : item
    }),
  },
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: `${base}brand/favicon.svg` }],
    ['link', { rel: 'icon', type: 'image/png', sizes: '48x48', href: `${base}brand/favicon.png` }],
    ['link', { rel: 'apple-touch-icon', sizes: '180x180', href: `${base}brand/apple-touch-icon.png` }],
    ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
    ['meta', { name: 'twitter:image', content: socialImage }],
    ['meta', { property: 'og:site_name', content: 'beui-vue' }],
    ['meta', { property: 'og:image', content: socialImage }],
    ['meta', { property: 'og:image:width', content: '1200' }],
    ['meta', { property: 'og:image:height', content: '630' }],
    ['meta', { property: 'og:image:alt', content: 'beui-vue: animated Vue 3 components' }],
  ] as HeadConfig[],
  // BEUI_SRC=1 serves the components from source so edits hot-reload during parity work.
  vite: process.env.BEUI_SRC ? {
    resolve: {
      alias: [
        { find: /^beui-vue\/style\.css$/, replacement: fileURLToPath(new URL('../../packages/ui/src/theme.css', import.meta.url)) },
        { find: /^beui-vue$/, replacement: fileURLToPath(new URL('../../packages/ui/src/index.ts', import.meta.url)) },
      ],
    },
  } : {},
}

const zhThemeConfig = {
  logo: { src: '/brand/logo.svg', alt: '' },
  nav: [
    { text: '安装', link: '/install' },
    { text: '组件目录', link: '/catalog' },
  ],
  socialLinks: [{ icon: 'github', link: repository }],
  outlineTitle: '本页内容',
  docFooter: { prev: '上一页', next: '下一页' },
  footer: { message: '基于 beUI 的独立 Vue 移植，依 MIT 许可证分发。' },
  langMenuLabel: '切换语言',
  returnToTopLabel: '回到顶部',
  sidebarMenuLabel: '菜单',
  darkModeSwitchLabel: '外观',
  lightModeSwitchTitle: '切换到浅色模式',
  darkModeSwitchTitle: '切换到深色模式',
  skipToContentLabel: '跳到正文',
}

const enThemeConfig = {
  logo: { src: '/brand/logo.svg', alt: '' },
  nav: [
    { text: 'Installation', link: '/en/install' },
    { text: 'Components', link: '/en/catalog' },
  ],
  socialLinks: [{ icon: 'github', link: repository }],
  outlineTitle: 'On this page',
  docFooter: { prev: 'Previous', next: 'Next' },
  footer: { message: 'An independent Vue port of beUI, distributed under the MIT license.' },
  langMenuLabel: 'Change language',
  returnToTopLabel: 'Return to top',
  sidebarMenuLabel: 'Menu',
  darkModeSwitchLabel: 'Appearance',
  lightModeSwitchTitle: 'Switch to light theme',
  darkModeSwitchTitle: 'Switch to dark theme',
  skipToContentLabel: 'Skip to content',
}

async function localizeHead(page: { relativePath: string; title: string; description: string; isNotFound?: boolean; frontmatter: Record<string, unknown> }, description: (lang: 'zh' | 'en') => string) {
  if (page.isNotFound || page.relativePath === '404.md' || page.relativePath === 'en/404.md') return
  const path = page.relativePath
    .replace(/^en\//, '')
    .replace(/(^|\/)index\.md$/, '$1')
    .replace(/\.md$/, '')
  const lang = page.relativePath.startsWith('en/') ? 'en' : 'zh'
  const zhUrl = new URL(path, site).href
  const enUrl = new URL(path === '' ? 'en/' : `en/${path}`, site).href
  const url = lang === 'en' ? enUrl : zhUrl
  const home = path === ''
  const head: HeadConfig[] = [
    ['link', { rel: 'canonical', href: url }],
    ['link', { rel: 'alternate', hreflang: 'zh-CN', href: zhUrl }],
    ['link', { rel: 'alternate', hreflang: 'en', href: enUrl }],
    ['link', { rel: 'alternate', hreflang: 'x-default', href: zhUrl }],
    ['meta', { property: 'og:url', content: url }],
    ['meta', { property: 'og:type', content: home ? 'website' : 'article' }],
    ['meta', { property: 'og:locale', content: lang === 'en' ? 'en_US' : 'zh_CN' }],
    ['meta', { property: 'og:title', content: home ? page.title : `${page.title} | beui-vue` }],
    ['meta', { property: 'og:description', content: page.description || description(lang) }],
  ]
  if (page.frontmatter.componentMarkdown) head.push(['link', { rel: 'alternate', type: 'text/markdown', href: `${url}.md` }])
  head.push(['meta', { name: 'twitter:title', content: home ? page.title : `${page.title} · beui-vue` }])
  if (page.description) head.push(['meta', { name: 'twitter:description', content: page.description }])
  for (const data of structuredData(path, url, lang, page)) head.push(['script', { type: 'application/ld+json' }, JSON.stringify(data)])
  page.frontmatter.head = [...(page.frontmatter.head as HeadConfig[] || []), ...head]
}

export default defineConfig({
  ...shared,
  title: 'beui-vue',
  locales: {
    root: {
      label: '简体中文',
      lang: 'zh-CN',
      title: 'beui-vue',
      titleTemplate: ':title · beui-vue',
      description: 'beUI 动效组件与界面区块的 Vue 3 实现，提供 TypeScript 类型、在线示例和中文文档，支持 Vite 与 Nuxt SSR。',
      themeConfig: zhThemeConfig,
    },
    en: {
      label: 'English',
      lang: 'en',
      link: '/en/',
      title: 'beui-vue',
      titleTemplate: ':title · beui-vue',
      description: 'beUI animated components and interface blocks rebuilt for Vue 3, with TypeScript types, live examples, Vite and Nuxt SSR support.',
      themeConfig: enThemeConfig,
    },
  },
  async buildEnd({ outDir }) {
    const { entries, aliases } = componentRoutes(readComponentPages())
    for (const prefix of ['', 'en/']) {
      for (const [alias, entry] of aliases) {
        const path = `${prefix}${entry.path.slice(1)}`
        const target = `${base}${path}`
        const fallback = target + entry.fragment
        const relative = `${prefix}${alias.slice(1)}.html`
        await mkdir(join(outDir, relative, '..'), { recursive: true })
        await writeFile(join(outDir, relative), `<!doctype html>
<html lang="${prefix ? 'en' : 'zh-CN'}"><head><meta charset="utf-8"><meta name="robots" content="noindex">
<link rel="canonical" href="${new URL(path, site)}"><title>beui-vue</title>
<script>location.replace(${JSON.stringify(target)} + location.search + (location.hash || ${JSON.stringify(entry.fragment)}))</script>
<noscript><meta http-equiv="refresh" content="0;url=${fallback}"></noscript></head>
<body><a href="${fallback}">${prefix ? 'View component' : '查看组件'}</a></body></html>
`)
      }
    }
    const markdown: Record<string, string> = JSON.parse(await readFile(new URL('../../.artifacts/component-markdown.json', import.meta.url), 'utf8'))
    for (const [file, text] of Object.entries(markdown)) {
      await writeFile(join(outDir, file), text)
    }
    // Like beui.dev, /components lands on the Components (motion) section.
    for (const prefix of ['', 'en/']) {
      const target = `${base}${prefix}components/motion`
      await mkdir(join(outDir, prefix), { recursive: true })
      await writeFile(join(outDir, `${prefix}components.html`), `<!doctype html><html lang="${prefix ? 'en' : 'zh-CN'}"><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${target}"><link rel="canonical" href="${new URL(`${prefix}components/motion`, site)}"><title>beui-vue</title><a href="${target}">${prefix ? 'Components' : '组件'}</a></html>`)
    }
    // The verification page was removed; keep old links landing on Installation.
    for (const prefix of ['', 'en/']) {
      const target = `${base}${prefix}install`
      await writeFile(join(outDir, `${prefix}verification.html`), `<!doctype html><html lang="${prefix ? 'en' : 'zh-CN'}"><meta charset="utf-8"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=${target}"><link rel="canonical" href="${new URL(`${prefix}install`, site)}"><title>beui-vue</title><a href="${target}">${prefix ? 'Installation' : '安装'}</a></html>`)
    }
    const skillRoot = '.well-known/agent-skills'
    const skill = await readFile(new URL('../../../skills/beui-vue/SKILL.md', import.meta.url), 'utf8')
    const description = /^description: (.+)$/m.exec(skill)?.[1].trim()
    if (!description) throw Error('beui-vue skill needs a description')
    const skillDir = join(outDir, skillRoot, 'beui-vue')
    await mkdir(skillDir, { recursive: true })
    await writeFile(join(skillDir, 'SKILL.md'), skill)
    const skillIndex = {
      $schema: 'https://schemas.agentskills.io/discovery/0.2.0/schema.json',
      skills: [{ name: 'beui-vue', type: 'skill-md', description, url: `/${skillRoot}/beui-vue/SKILL.md`, digest: `sha256:${createHash('sha256').update(skill).digest('hex')}` }],
    }
    await writeFile(join(outDir, skillRoot, 'index.json'), JSON.stringify(skillIndex, null, 2))
    const zh = [
      '# beui-vue', '',
      '> beUI 动效组件与界面区块的 Vue 3 实现，由 stickerwu 独立维护。', '',
      `- [安装与使用](${site}install)`,
      `- [关于 beui-vue](${site}about)`,
      `- [组件目录](${site}catalog)`,
      `- [动效指南](${site}docs/motion-patterns)：何时加动效、动效 token、时长范围与减少动效`,
      `- [AI Agent 指南](${site}docs/ai-agents)：agent skill、MCP 服务（${site}mcp）与注册表端点`,
      `- [Agent skill 索引](${site}${skillRoot}/index.json)`,
      `- [注册表索引](${site}r/index.json)：shadcn-vue 注册表，条目位于 ${site}r/{slug}.json`,
      `- [完整索引](${site}llms-full.txt)：每个组件的说明、安装名与注册表条目`,
      `- [English documentation](${site}en/)`,
      `- [Vue 源码](${repository})`,
      '- [上游 beUI](https://github.com/starc007/ui-components)', '',
      '## 组件与区块', '',
      ...Array.from(entries.values(), entry => `- [${entry.title}](${site}${entry.path.slice(1)}${entry.fragment})`),
    ]
    const en = [
      '# beui-vue', '',
      '> beUI animated components and interface blocks, rebuilt for Vue 3 and maintained independently by stickerwu.', '',
      `- [Installation](${site}en/install)`,
      `- [About beui-vue](${site}en/about)`,
      `- [Component catalog](${site}en/catalog)`,
      `- [Motion guide](${site}en/docs/motion-patterns): when to animate, motion tokens, timing ranges and reduced motion`,
      `- [AI agent guide](${site}en/docs/ai-agents): agent skill, MCP server (${site}mcp) and registry endpoints`,
      `- [Agent skill index](${site}${skillRoot}/index.json)`,
      `- [Registry index](${site}r/index.json): shadcn-vue registry, items at ${site}r/{slug}.json`,
      `- [Full index](${site}llms-full.txt): every component with its description, install slugs and registry item`,
      `- [中文文档](${site})`,
      `- [Vue source](${repository})`,
      '- [Upstream beUI](https://github.com/starc007/ui-components)', '',
      '## Components and blocks', '',
      ...Array.from(entries.values(), entry => `- [${entry.title}](${site}en/${entry.path.slice(1)}${entry.fragment})`),
    ]
    await writeFile(join(outDir, 'llms.txt'), zh.join('\n') + '\n')
    await mkdir(join(outDir, 'en'), { recursive: true })
    await writeFile(join(outDir, 'en', 'llms.txt'), en.join('\n') + '\n')
    await writeFile(join(outDir, 'llms-full.txt'), llmsFull())
  },
  transformPageData(page) {
    return localizeHead(page as never, lang => lang === 'en'
      ? 'beUI animated components and interface blocks rebuilt for Vue 3, with TypeScript types, live examples, Vite and Nuxt SSR support.'
      : 'beUI 动效组件与界面区块的 Vue 3 实现，提供 TypeScript 类型、在线示例和中文文档，支持 Vite 与 Nuxt SSR。')
  },
})
