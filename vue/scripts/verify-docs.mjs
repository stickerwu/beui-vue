import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile, readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { publishedInstallSlugs } from './published-api.mjs'
import { componentRoutes, readComponentPages, siteURL } from './routes.mjs'

const root = 'docs/.vitepress/dist'
const {entries} = JSON.parse(await readFile('catalog.json', 'utf8'))
const publishedSlugs = publishedInstallSlugs()
const pages = readComponentPages()
const {entries: routes, canonical: componentPaths, aliases} = componentRoutes(pages)
const pagesByPath = new Map(pages.map(page => [page.path, page]))
const sitemap = await readFile(join(root, 'sitemap.xml'), 'utf8')
const fullIndex = await readFile(join(root, 'llms-full.txt'), 'utf8')
const registry = JSON.parse(await readFile(join(root, 'r/index.json'), 'utf8'))
const registryItems = new Map(registry.items.map(item => [item.name, item]))
assert.deepEqual([...registryItems.keys()], entries.map(entry => entry.slug))
const canonical = value => `<link rel="canonical" href="${value}"`
const suffixes = ['', '-preview', '-install', '-api-reference']

/** Both locales ship every page: Chinese at the root, English under /en. */
const locales = [
  {prefix: '', lang: 'zh-CN', llms: join(root, 'llms.txt')},
  {prefix: 'en/', lang: 'en', llms: join(root, 'en', 'llms.txt')},
]
for (const locale of locales) {
  const index = await readFile(locale.llms, 'utf8')
  const file = (path, ext) => join(root, locale.prefix + (path === '/' ? 'index' : path.slice(1)) + ext)
  const htmlOf = path => readFile(file(path, '.html'), 'utf8')
  const url = path => siteURL + locale.prefix + path.slice(1)
  for (const path of [...componentPaths, '/', '/catalog', '/install', '/themes', '/docs/motion-patterns', '/docs/ai-agents']) {
    const html = await htmlOf(path)
    assert(html.includes(`<html lang="${locale.lang}"`), `${locale.prefix}${path} lang`)
    assert(html.includes(canonical(url(path))), url(path))
    assert(html.includes(`property="og:url" content="${url(path)}"`), url(path))
    assert(sitemap.includes(`<loc>${url(path)}</loc>`), url(path))
    assert(html.includes('rel="icon"'), url(path))
    assert(html.includes(`hreflang="zh-CN" href="${siteURL}${path.slice(1)}"`), `${url(path)} zh-CN alternate`)
    assert(html.includes(`hreflang="en" href="${siteURL}en/${path.slice(1)}"`), `${url(path)} en alternate`)
    if (!componentPaths.has(path)) continue
    assert(html.includes(`rel="alternate" type="text/markdown" href="${url(path)}.md"`), `${url(path)} Markdown alternate`)
    const markdown = await readFile(file(path, '.md'), 'utf8')
    assert(markdown.startsWith('# '), `${url(path)}.md should begin with a title`)
    assert(!/^componentPage:/m.test(markdown), `${url(path)}.md leaked VitePress frontmatter`)
    const overview = pagesByPath.get(path)
    if (overview?.split) {
      assert(!html.includes('class="beui-demo"'), `${url(path)} overview rendered a demo`)
      for (const entry of overview.entries) {
        assert(markdown.includes(`[${entry.title}](${url(entry.path)}.md)`), `${url(path)} missing ${entry.slug} Markdown link`)
        const summary = locale.lang === 'en' ? entry.description : entry.descriptionZh
        assert(summary && markdown.includes(summary), `${url(path)} missing localized ${entry.slug} summary`)
        for (const suffix of suffixes) {
          const id = entry.examples[0] + suffix
          assert(html.includes(`<a id="${id}" href="/${locale.prefix}${entry.path.slice(1)}#${id}"`), `${url(path)}#${id} missing focusable link`)
        }
      }
    }
  }
  for (const [slug, entry] of routes) {
    const {path, fragment} = entry
    assert(index.includes(`(${url(path)}${fragment})`), url(path))
    const html = await htmlOf(path)
    assert(html.includes('class="beui-demo" data-ready="false"'), path)
    const id = fragment.slice(1) || (path !== entry.pagePath ? entry.examples[0] : null)
    if (id) for (const suffix of suffixes) assert(html.includes(`id="${id}${suffix}"`), `${url(path)}#${id}${suffix}`)
    const markdown = await readFile(file(path, '.md'), 'utf8')
    assert(markdown.includes(`npx shadcn-vue@latest add @beui-vue/${slug}\n`), `${url(path)}.md install command`)
    assert(markdown.includes('\n```vue\n') && /^#{2,3} (API Reference|API 参考)$/m.test(markdown), `${url(path)}.md usage and API`)
    assert(fullIndex.includes(`- Registry item: ${siteURL}r/${slug}.json\n`), `llms-full.txt missing ${slug}`)
    const item = JSON.parse(await readFile(join(root, 'r', `${slug}.json`), 'utf8'))
    assert.equal(item.meta.page, siteURL + path.slice(1) + fragment)
    assert.equal(registryItems.get(slug).meta.page, item.meta.page)
    assert.equal(item.title, entry.title)
    if (path !== entry.pagePath) {
      const summary = locale.lang === 'en' ? entry.description : entry.descriptionZh
      assert(markdown.startsWith(`# ${entry.title}\n\n${summary}\n`), `${url(path)}.md variant copy`)
    }
    const [entryImport] = item.docs.split('\n')
    assert(markdown.includes(entryImport.replace('Use it with: ', '')), `${url(path)}.md registry entry import`)
    // Shared pages such as Table carry a separate install section per slug.
    const sections = markdown.split(/^#{2,3} (?:Install|安装)\r?$/m).slice(1)
    const section = sections.find(text => text.includes(`npx shadcn-vue@latest add @beui-vue/${slug}\n`))
    assert(section?.includes("import '@/components/beui/styles.css'"), `${slug}: missing copied styles`)
    const inNpm = publishedSlugs.has(slug)
    for (const line of ['npm install beui-vue', "import 'beui-vue/style.css'"]) {
      assert.equal(section.includes(`\n${line}\n`), inNpm, `${slug}: npm availability for ${line}`)
    }
    if (!inNpm) {
      const usage = section.match(/```vue\n([\s\S]*?)\n```/)?.[1]
      assert(usage && !/(?:from\s+|import\s*)['"]beui-vue(?:\/[^'"]*)?['"]/.test(usage), `${slug}: registry-only Usage imports the package`)
      const targets = new Set(item.files.map(file => `@/${file.target.replace(/\.ts$/, '')}`))
      for (const [, imported] of usage.matchAll(/(?:from\s+|import\s*)['"](@\/components\/beui\/[^'"]+)['"]/g)) {
        assert(targets.has(imported), `${slug}: ${imported} is missing from the registry item`)
      }
    }
  }
  for (const [path, entry] of aliases) {
    const html = await htmlOf(path)
    const target = `/${locale.prefix}${entry.path.slice(1)}`
    assert(html.includes(`<html lang="${locale.lang}"`), `${url(path)} redirect language`)
    assert(html.includes(canonical(url(entry.path))), `${url(path)} redirect canonical`)
    assert(html.includes(`<noscript><meta http-equiv="refresh" content="0;url=${target}${entry.fragment}"`), `${url(path)} redirect fallback`)
    assert(html.includes(`location.replace("${target}" + location.search + (location.hash || "${entry.fragment}"))`), `${url(path)} redirect query and hash`)
    assert(!sitemap.includes(`<loc>${url(path)}</loc>`), `${url(path)} redirect in sitemap`)
    await assert.rejects(stat(file(path, '.md')), {code: 'ENOENT'}, `${url(path)} redirect has a Markdown file`)
  }
  assert(index.includes('beui-vue'), locale.llms)
  for (const path of ['/docs/motion-patterns', '/docs/ai-agents']) assert(index.includes(`(${url(path)})`), `${locale.llms} ${path}`)
}
const publishedMarkdown = (await readdir(root, {recursive: true}))
  .map(file => file.replaceAll('\\', '/'))
  .filter(file => file.endsWith('.md') && !file.startsWith('.well-known/')).sort()
assert.deepEqual(publishedMarkdown, locales.flatMap(locale => [...componentPaths].map(path => `${locale.prefix}${path.slice(1)}.md`)).sort())
const skillIndex = JSON.parse(await readFile(join(root, '.well-known/agent-skills/index.json'), 'utf8'))
const skill = skillIndex.skills.find(entry => entry.name === 'beui-vue')
assert(skill, 'Missing beui-vue skill')
const skillText = await readFile(join(root, skill.url), 'utf8')
assert.equal(skillText, await readFile('../skills/beui-vue/SKILL.md', 'utf8'))
assert.equal(skill.digest, `sha256:${createHash('sha256').update(skillText).digest('hex')}`)
const slugs = new Set(entries.map(entry => entry.slug))
for (const row of skillText.split('\n').filter(line => line.startsWith('| ')).slice(2)) {
  for (const [, slug] of row.split('|')[2].matchAll(/`([^`]+)`/g)) assert(slugs.has(slug), `Unknown install slug in skill picker: ${slug}`)
}
const chinese = await readFile(join(root, 'index.html'), 'utf8')
const english = await readFile(join(root, 'en', 'index.html'), 'utf8')
assert(/[一-鿿]/.test(chinese), 'Chinese home copy')
// The locale switcher keeps its own label;
// everything else on the English home must come from the English dictionary.
const stripQuotes = html => html
  .replace(/<script[\s\S]*?<\/script>/g, '')
  .replace(/简体中文/g, '')
assert(!/[一-鿿]/.test(stripQuotes(english)), 'English home copy must not fall back to Chinese')
assert(chinese.includes('application/ld+json') && chinese.includes('starc007/ui-components'))
for (const file of ['social.png', 'favicon.png', 'beui-vue.png', 'apple-touch-icon.png']) assert((await stat(join(root, 'brand', file))).size > 100)
console.log(`${componentPaths.size} component pages (${pages.filter(page => page.split).length} variant overviews) and Markdown twins × ${locales.length} locales, ${aliases.size} aliases per locale, ${routes.size} registry items verified`)
