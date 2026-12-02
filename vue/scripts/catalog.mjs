import { execFileSync } from 'node:child_process'
import { mkdir, readFile, readdir, unlink, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { parse as parseSfc } from 'vue/compiler-sfc'
import { readPorts } from './ports.mjs'
import { expectedExamples } from './acceptance.mjs'
import { componentRoutes, siteURL } from './routes.mjs'
import { registryUsage } from './registry-usage.mjs'
import { copiedImport, copiedStyles } from './registry-imports.mjs'
import { apiDocs } from './api-docs.mjs'
import { npmUsage, publishedApi, publishedInstallSlugs, publishedVersion } from './published-api.mjs'

// Temporarily read upstream beUI 2cafd3de directly. After the root sync, pin the
// equivalent commit in this repository's history so CI checkouts can resolve it.
const baseline = 'ece4c45c145a40ffaa1871cb049da0f00e450162'
const root = new URL('../', import.meta.url)
const repo = fileURLToPath(new URL('../', root))
const ports = await readPorts()

function pinnedModule(path) {
  const file = execFileSync('git', ['show', `${baseline}:${path}`], {cwd: repo, encoding: 'utf8'})
  return ts.transpileModule(file, {compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022}}).outputText
}

/**
 * Chinese meta description: the page's own description, cut at a sentence or clause end
 * near 110 characters (Baidu shows about 78, Google about 120), then the Vue install note.
 */
function zhDescriptionFor(text) {
  const suffix = 'Vue 3 源码，支持 Nuxt，可用 shadcn-vue 一键安装。'
  let body = text.trim()
  if (body.length > 110) {
    const cut = Math.max(...['。', '；', '，'].map(mark => body.lastIndexOf(mark, 110)))
    body = cut > 40 ? body.slice(0, cut) + '。' : body.slice(0, 110) + '…'
  }
  if (!/[。！？…]$/.test(body)) body += '。'
  return body + suffix
}

const moduleURL = source => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`
const guides = moduleURL(pinnedModule('lib/agent-guides.ts'))
const registryModule = moduleURL(pinnedModule('lib/registry.ts').replace('@/lib/agent-guides', guides))
const {registry, INSTALL_SLUGS} = await import(registryModule)
// Sections with their own top-level path (/charts, /micro-interactions, ...) instead of /components/<category>.
const componentPathsModule = moduleURL(pinnedModule('lib/component-paths.ts'))
const {categoryPath} = await import(componentPathsModule)
const {isSplitPage} = await import(moduleURL(pinnedModule('lib/variant-pages.ts')
  .replace('@/lib/component-paths', componentPathsModule).replace('@/lib/registry', registryModule)))
const registryParents = new Map(registry.flatMap(category => category.components.map(page =>
  [`${categoryPath(category.slug)}/${page.slug}`, {page, split: isSplitPage(page)}],
)))
const upstreamEntries = registry.flatMap(category => category.components.flatMap(page => {
  const variants = page.examples?.filter(example => example.installSlug) ?? []
  const section = categoryPath(category.slug).slice(1)
  return (variants.length ? variants : [page]).map(item => ({
    slug: item.installSlug || page.slug, category: category.slug, title: item.name,
    page: `https://beui.dev/${section}/${page.slug}`, source: item.file,
    credit: item.credit || page.credit || null,
    examples: (variants.length ? [item] : page.examples ?? []).map(example => ({slug: example.slug, title: example.name, source: example.previewFile, previewKey: example.previewKey, credit: example.credit || null})),
  }))
}))
if (new Set(upstreamEntries.map(entry => entry.slug)).size !== upstreamEntries.length || JSON.stringify(upstreamEntries.map(item => item.slug)) !== JSON.stringify(INSTALL_SLUGS)) throw Error('Pinned registry mismatch')
for (const slug of Object.keys(ports)) if (!INSTALL_SLUGS.includes(slug)) throw Error(`Unknown port: ${slug}`)
// `entries` are the install slugs with a Vue port: the docs, registry, sitemap and tests cover
// exactly these. `pending` lists the baseline's install slugs that have no Vue port yet, so a
// baseline bump shows what is left to port instead of hiding it.
const entries = upstreamEntries.filter(entry => ports[entry.slug])
const pending = upstreamEntries.filter(entry => !ports[entry.slug]).map(entry => entry.slug)
const snapshotURL = new URL('catalog.json', root)
const snapshot = JSON.stringify({baseline, pending, entries}, null, 2) + '\n'
if (process.argv.includes('--snapshot')) await writeFile(snapshotURL, snapshot)
// Compare without line endings: a Windows checkout with core.autocrlf has CRLF in the file.
else if (snapshot !== (await readFile(snapshotURL, 'utf8')).replaceAll('\r\n', '\n')) throw Error('Run catalog.mjs --snapshot to review baseline changes')

async function standaloneExample(source, file) {
  source = source.replaceAll('\r\n', '\n')
  const imports = [...source.matchAll(/^import \{ [^\n}]+ \} from '(\.{1,2}\/[^']+)'$/gm)]
  for (const [statement, location] of imports) {
    if (location.endsWith('.vue')) continue
    const helper = (await readFile(new URL(`${location}.ts`, file), 'utf8')).replaceAll('\r\n', '\n')
    const vueImports = new Set()
    const importsVue = /^import \{([^\n}]+)\} from 'vue'$/gm
    for (const code of [source, helper]) {
      for (const match of code.matchAll(importsVue)) {
        for (const variable of match[1].split(',').map(value=>value.trim())) vueImports.add(variable)
      }
    }
    // Docs-only plumbing: a DemoFrame can pin the example. Copyable usage never has a frame.
    const pinnedVariant = /^import \{ previewVariantKey \} from '[^']+'\n/m
    if (pinnedVariant.test(helper)) vueImports.delete('inject')
    const body = helper.replace(importsVue,'').replace(pinnedVariant,'')
      .replace(/^ *\/\/ Pinned by the surrounding DemoFrame[^\n]*\n/m,'')
      .replace('inject(previewVariantKey, undefined)','undefined as string | undefined')
      .trim().replace(/^export (?=(?:async function|function|const|type|interface)\b)/gm, '')
    source = source.replace(importsVue,'').replace(statement,`import { ${[...vueImports].join(', ')} } from 'vue'\n\n${body}\n`)
  }
  const styles = [...source.matchAll(/<style scoped src="(\.[^"]+\.css)"><\/style>/g)]
  for (const [statement, location] of styles) {
    source = source.replace(statement, `<style scoped>\n${(await readFile(new URL(location, file), 'utf8')).trim()}\n</style>`)
  }
  return source
}

function assertStandaloneUsage(source, file) {
  const {descriptor} = parseSfc(source, {filename: file.href})
  for (const script of [descriptor.script, descriptor.scriptSetup]) {
    if (!script) continue
    if (script.src) throw Error(`${file.href}: Usage references an external script`)
    const code = ts.createSourceFile('Usage.ts', script.content, ts.ScriptTarget.Latest, true)
    const visit = node => {
      const specifier = ts.isImportDeclaration(node) || ts.isExportDeclaration(node)
        ? node.moduleSpecifier
        : ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword
          ? node.arguments[0] : undefined
      if (specifier && ts.isStringLiteralLike(specifier) && specifier.text.startsWith('.')) {
        throw Error(`${file.href}: Usage still imports ${specifier.text}`)
      }
      ts.forEachChild(node, visit)
    }
    visit(code)
  }
  if (descriptor.styles.some(style => style.src)) throw Error(`${file.href}: Usage references an external stylesheet`)
}

if (process.argv.includes('--docs')) {
  const relatedSource = pinnedModule('lib/seo.ts')
  const {relatedComponents} = await import(moduleURL(`import {registry, allComponents} from '${registryModule}'\n${relatedSource.slice(relatedSource.indexOf('const RELATED_FAMILIES'))}`))
  const docs = new URL('docs/', root)
  const readJson = async path => JSON.parse(await readFile(new URL(path, docs), 'utf8'))
  const pagesZh = await readJson('.vitepress/theme/i18n/pages.zh.json')
  const variantsZh = await readJson('.vitepress/theme/i18n/variants.zh.json')
  // The one-line summary under each page title: upstream's lib/component-summaries.ts, and
  // its Chinese counterpart. A ported page without a Chinese line fails the build.
  const summariesZh = await readJson('.vitepress/theme/i18n/summaries.zh.json')
  const {componentSummaries} = await import(moduleURL(pinnedModule('lib/component-summaries.ts')))
  const pageSlugs = new Set(entries.map(entry => new URL(entry.page).pathname.split('/').at(-1)))
  const missingSummaries = [...pageSlugs].filter(slug => !componentSummaries[slug] || !summariesZh[slug])
  if (missingSummaries.length) throw Error(`Missing one-line summaries (en or summaries.zh.json) for: ${missingSummaries.join(', ')}`)
  const {variantCopy} = await import(moduleURL(pinnedModule('lib/variant-copy.ts')))
  const vueCopy = text => text.replaceAll('React', 'Vue').replaceAll('Next.js', 'Nuxt')
    .replaceAll('Framer Motion', 'motion-v').replaceAll('Tailwind, ', '').replaceAll('shadcn', 'shadcn-vue')
  function variantCopyFor(slug) {
    const copy = variantCopy[slug]
    const descriptionZh = variantsZh[slug]
    if (!copy || !descriptionZh) throw Error(`Missing bilingual variant copy for ${slug}`)
    return {
      title: copy.name,
      description: vueCopy(copy.summary),
      descriptionZh,
      seo: {
        en: {title: vueCopy(copy.title), description: vueCopy(copy.description)},
        zh: {title: `${copy.name} · Vue 3`, description: zhDescriptionFor(descriptionZh)},
      },
    }
  }
  const variantMetadata = new Map()
  // Search titles and descriptions per page slug: English from beui.dev's lib/component-seo.ts
  // (React wording turned into Vue), Chinese written for Baidu and Google queries.
  const seoEn = await readJson('.vitepress/theme/i18n/seo.en.json')
  const seoZh = await readJson('.vitepress/theme/i18n/seo.zh.json')
  const sectionsZh = await readJson('.vitepress/theme/i18n/sections.zh.json')
  const routeGroups = Map.groupBy(entries, entry => new URL(entry.page).pathname)
  const packageSource = new URL('packages/ui/src/', root)
  const publishedSlugs = publishedInstallSlugs()
  const releasedApi = publishedApi(repo)
  const exports = new Map()
  for (const filename of await readdir(packageSource, {recursive: true})) {
    if (!filename.endsWith('.ts')) continue
    const file = new URL(filename.replaceAll('\\', '/'), packageSource)
    const source = await readFile(file, 'utf8')
    // Plain TypeScript install items (sound recipes and confetti) have named exports.
    for (const match of source.matchAll(/^export (?:const|function) (\w+)\b/gm)) exports.set(match[1], file)
    for (const match of source.matchAll(/export \{\s*default as (\w+)\s*\} from '([^']+\.vue)'/g)) {
      exports.set(match[1], new URL(match[2], file))
    }
  }
  // Section copy follows beui.dev's Docs.category messages, with React → Vue (and without the
  // Tailwind/shadcn wording, which does not apply to this package).
  const sectionCopy = {
    motion: ['Components', '/components/motion', 'Animated Vue components', 'Explore free, open-source animated Vue components built with Motion. Copy the TypeScript source into your app and customize every interaction.', 'All animated components'],
    blocks: ['Blocks', '/components/blocks', 'Animated Vue UI blocks', 'Explore product-ready animated Vue blocks built with Motion. Copy complete interactions into your app and adapt the source to your product.', 'All animated blocks'],
    agents: ['AI Agents', '/components/agents', 'Animated AI agent components', 'Build clear, responsive AI experiences with open-source Vue components for agent reasoning, progress, tool activity, and conversation states.', 'All agent components'],
    charts: ['Charts', '/charts', 'Animated Vue charts', 'Explore interactive activity heatmaps, monthly returns, and price target charts. Copy the Vue source and customize it for your data.', 'All charts'],
    casino: ['Casino', '/casino', 'Animated Vue casino games', 'Explore animated crash, mines, plinko and slide games with fair built-in outcomes or server-decided results. Copy the Vue source and wire it to your own game logic.', 'All casino games'],
    'micro-interactions': ['Micro Interactions', '/micro-interactions', 'Micro Interactions', 'Small animated controls for Vue: likes, votes, saves, follows, polls, reactions, sharing, downloads, deletes and more. Copy the source and drop them in.', 'All micro interactions', 'Small animated controls for Vue. Copy the source and drop them in.'],
    sounds: ['Sounds', '/sounds', 'Sounds', 'Forty-eight interface sounds for Vue: tap, press, type, select, toggle, open, close, success, error, notify, check, send and more. Synthesized live with Web Audio, no audio files. Install one or all.', 'All sounds', 'Interface sounds for the web, synthesized live. Press one to hear it.'],
  }
  // Section <title>s, after beui.dev's ("Animated React Components: Free Framer Motion UI").
  const sectionSeo = {
    motion: {en: 'Animated Vue Components: Free motion-v UI for Vue 3', zh: 'Vue 动画组件库：免费开源的 Vue 3 动效组件'},
    blocks: {en: 'Animated Vue UI Blocks: Product-Ready Motion', zh: 'Vue 动画界面区块：开箱即用的交互模块'},
    agents: {en: 'AI Agent Components: Animated Vue AI Interfaces', zh: 'Vue AI Agent 组件：聊天与智能体界面'},
    charts: {en: 'Animated Vue Charts: Heatmaps, Candlesticks and More', zh: 'Vue 动画图表组件：热力图、K 线图等'},
    casino: {en: 'Animated Vue Casino Games: Crash, Mines, Plinko and Slide', zh: 'Vue 游戏组件：Crash、Mines、Plinko 与 Slide'},
    'micro-interactions': {en: 'Vue Micro Interactions: Animated Like, Vote, Copy and Follow Buttons', zh: 'Vue 微交互组件：点赞、投票、复制与关注按钮'},
    sounds: {en: 'UI Sound Effects for Vue: 48 Web Audio Interface Sounds', zh: 'Vue 界面音效：48 个 Web Audio 实时合成的 UI 声音'},
  }
  const guidesZh = await readJson('.vitepress/theme/i18n/guides.zh.json').catch(() => ({}))
  const {componentDates} = await import(moduleURL(pinnedModule('lib/component-dates.ts')))
  const nativeCatalog = JSON.parse(execFileSync('git', ['show', `${baseline}:lib/native/catalog.json`], {cwd: repo, encoding: 'utf8', maxBuffer: 1 << 28}))
  const isNewBadge = item => item.badge === 'new' && Date.parse(`${item.launchedAt}T00:00:00Z`) + 7 * 86400000 > Date.now()
  const creditOf = credit => credit ? {name: credit.name, url: credit.url, avatar: credit.avatar ?? null} : null
  // Home tiles show what beui.dev's LandingComponentCard shows: the page-level preview
  // (`<category>/<page slug>`) when one exists, otherwise the first example.
  const previewKeys = new Set([...execFileSync('git', ['show', `${baseline}:components/previews/index.tsx`], {cwd: repo, encoding: 'utf8'}).matchAll(/^\s*"([a-z-]+\/[a-z0-9-]+)":/gm)].map(match => match[1]))
  const tileOf = (category, page, group) => {
    const examples = group.flatMap(entry => (entry.examples ?? []).map(example => ({slug: entry.slug, variant: entry.examples.length > 1 ? example.slug : null, key: example.previewKey})))
    const pageKey = `${category}/${page.slug}`
    const target = (previewKeys.has(pageKey) && examples.find(example => example.key === pageKey))
      || examples.find(example => example.key === page.examples?.[0]?.previewKey)
    return target ? {slug: target.slug, variant: target.variant} : {slug: group[0].slug, variant: null}
  }
  const sourceDate = group => {
    const files = group.map(entry => exports.get(ports[entry.slug]?.name)).filter(Boolean).map(file => fileURLToPath(file))
    if (!files.length) return null
    return execFileSync('git', ['log', '-1', '--format=%cs', '--', ...files], {cwd: repo, encoding: 'utf8'}).trim() || null
  }
  const portedPages = new Set([...routeGroups.keys()].map(path => path.split('/').at(-1)))
  const pages = [...routeGroups].map(([path, group]) => {
    const {page, split} = registryParents.get(path)
    const description = page.description.replaceAll('React', 'Vue')
    // Same credit rules as beui.dev: one shared contributor shows once under the title,
    // otherwise "Includes designs by" lists each contributor and links to their example.
    const exampleCredits = page.examples?.map(example => example.credit) ?? []
    const sharedCredit = exampleCredits.length > 0 && exampleCredits.every(credit => credit && credit.url === exampleCredits[0]?.url) ? exampleCredits[0] : undefined
    const pageCredit = page.credit ?? sharedCredit
    const creditGroups = pageCredit ? [] : Object.values((page.examples ?? []).reduce((groups, example) => {
      if (!example.credit) return groups
      groups[example.credit.url] ??= {credit: creditOf(example.credit), examples: []}
      groups[example.credit.url].examples.push(example.slug)
      return groups
    }, {}))
    const native = nativeCatalog.components.find(component => component.slug === page.slug)
    const guide = page.guide ? {
      introduction: page.guide.introduction,
      composition: page.guide.composition,
      connections: page.guide.connections.map(({slug, name, description}) => ({slug, name, description})),
    } : null
    return {
      slug: page.slug, title: page.name, description,
      summary: vueCopy(componentSummaries[page.slug]),
      zh: {...(pagesZh[page.slug] ?? {description}), summary: summariesZh[page.slug], ...(guidesZh[page.slug] ? {guide: guidesZh[page.slug]} : {})},
      category: group[0].category, path,
      // Upstream's three related pages, skipping any that have no Vue port yet.
      relatedSlugs: relatedComponents(group[0].category, page.slug, 24).filter(item => portedPages.has(item.slug)).slice(0, 3).map(item => item.slug),
      launchedAt: page.launchedAt ?? null,
      isNew: isNewBadge(page),
      credit: creditOf(pageCredit), sharedCredit: Boolean(sharedCredit), creditGroups,
      guide,
      updatedAt: componentDates(group[0].category, page.slug).updatedAt,
      // Last commit that touched this page's Vue sources; the sitemap's <lastmod>.
      sourceUpdatedAt: sourceDate(group),
      native: native ? {description: native.description} : null,
      tile: tileOf(group[0].category, page, group),
      split,
      // Upstream seeds a page-level install with `file` plus `extraFiles`; a variant install only with its own file.
      entries: group.map(entry => {
        const example = page.examples?.find(item => item.installSlug === entry.slug)
        const copy = split ? variantCopyFor(entry.slug) : null
        if (copy) variantMetadata.set(entry.slug, copy.seo)
        return {
          slug: entry.slug, title: copy?.title ?? entry.title, category: entry.category,
          path: split ? `${path}/${example.slug}` : path,
          fragment: !split && example ? `#${example.slug}` : '',
          examples: entry.examples.map(item => item.slug),
          pagePath: path,
          description: copy?.description ?? example?.description?.replaceAll('React', 'Vue') ?? description,
          descriptionZh: copy?.descriptionZh ?? null,
          ...(page.extraFiles?.length && !example ? {extraFiles: page.extraFiles} : {}),
        }
      }),
    }
  })
  // A gallery section (Micro Interactions, Sounds) also has the one line shown under its heading.
  const sections = Object.entries(sectionCopy).map(([slug, [name, path, heading, description, allLabel, subheading]]) => ({
    slug, name, path, heading, description, allLabel, ...(subheading ? {subheading} : {}), zh: sectionsZh[slug] ?? {name, heading, description, allLabel}, entries: pages.filter(page => page.category === slug),
  }))

  const apiZh = await readJson('.vitepress/theme/i18n/api.zh.json').catch(() => ({}))
  const missingZh = new Set()
  const apiGaps = {}
  const vueFileOf = name => exports.has(name) ? fileURLToPath(exports.get(name)) : undefined
  const publishedFileOf = name => {
    const file = vueFileOf(name)
    return file && releasedApi.exists(file) ? file : undefined
  }
  const {aliases, entries: routes} = componentRoutes(pages)
  const markdown = {}

  // Mirrors beui.dev's component page (src/routes/-pages/component-page.tsx):
  // - no examples: preview, then Install, then API Reference;
  // - examples: one block per example (title, file, credit, preview tabs, plus the API
  //   of its file — only the last block when every example shares one file), then Install;
  // - examples with their own install slug: Install and API inside each block instead.
  // A page's <title> and meta description. A variant page (one install slug of a
  // multi-variant page) leads with the variant name and shares the page's description.
  function searchCopy(slug, locale) {
    if (locale === 'en') {
      const seo = seoEn[slug]
      if (!seo) return null
      return seo
    }
    const seoTitle = seoZh[slug]
    const zhDescription = pagesZh[slug]?.description
    if (!seoTitle || !zhDescription) return null
    return { title: seoTitle, description: zhDescriptionFor(zhDescription) }
  }

  function apiMarkdown(docs, copy) {
    const inlineCode = value => {
      const text = value.replace(/\s+/g, ' ')
      const length = Math.max(0, ...[...text.matchAll(/`+/g)].map(match => match[0].length))
      const fence = '`'.repeat(length + 1)
      return length ? `${fence} ${text} ${fence}` : `${fence}${text}${fence}`
    }
    return docs.length ? docs.map(doc => [
      ...(doc.displayName ? [`**${doc.displayName}**`, ''] : []),
      ...doc.rows.map(row => {
        const parts = [`- ${inlineCode(row.name)} (${inlineCode(row.type)})`]
        if (row.required) parts.push(` · ${copy.required}`)
        if (row.defaultValue != null) parts.push(` · ${copy.defaultValue} ${inlineCode(row.defaultValue || '""')}`)
        if (row.availability) parts.push(` · **${row.availability}**`)
        if (row.description) parts.push(` — ${row.description.replace(/\s+/g, ' ')}`)
        return parts.join('')
      }),
    ].join('\n')).join('\n\n') : copy.noApi
  }

  async function componentDocument(path, base, group, parent, locale, variant) {
    const {page: regPage} = registryParents.get(parent.path)
    // `base` is '' for the Chinese root locale and 'en/' for English; the extra
    // folder level moves every relative import one directory further from docs/.
    const prefix = '../'.repeat(path.split('/').length - 2 + base.split('/').filter(Boolean).length)
    const copy = locale === 'zh' ? {
      install: '安装', installDescription: '通过包管理器安装，或手动复制源码。', api: 'API 参考', preview: '预览', newBadge: '新',
      usage: '用法', variants: '变体', required: '必填', defaultValue: '默认值', noApi: '此条目没有已记录的属性或事件。',
      npmUsage: '下方示例使用 npm 包。安装后，在应用入口导入样式一次。',
      sourceOnly: `当前源码支持，npm ${publishedVersion} 尚未包含`,
      registryUsage: '如需复制源码，在已配置 shadcn-vue 的项目中运行以下命令。示例导入路径中的 `@` 指向 `src`，共享样式在应用入口导入一次。',
      description: text => `${text} — 为 Vue 3 重制的 beUI 动画组件，附 TypeScript 示例、API 参考与原版源码。`,
    } : {
      install: 'Install', installDescription: 'Add it with your package manager, or copy the source manually.', api: 'API Reference', preview: 'Preview', newBadge: 'New',
      usage: 'Usage', variants: 'Variants', required: 'Required', defaultValue: 'Default', noApi: 'This item has no documented props or events.',
      npmUsage: 'The example below uses the npm package. Import its styles once in your app entry.',
      sourceOnly: `Current source only. Unavailable in npm ${publishedVersion}`,
      registryUsage: 'To copy the source, run the following command in a project set up with shadcn-vue. The imports assume that `@` points to `src`. Import the shared styles once in your app entry.',
      description: text => `${text} — beUI animated components rebuilt for Vue 3. TypeScript examples, API reference and original beUI source.`,
    }
    const localizeDocs = docs => locale === 'en' ? docs : docs.map(doc => ({...doc, rows: doc.rows.map(row => {
      if (row.description && !apiZh[row.description]) missingZh.add(row.description)
      return {...row, description: apiZh[row.description] ?? row.description}
    })}))
    const literal = value => JSON.stringify(value).replaceAll('<', '\\u003c')
    const overview = parent.split && !variant
    const imports = overview
      ? [`import VariantOverview from '${prefix}.vitepress/theme/VariantOverview.vue'`]
      : [`import DemoFrame from '${prefix}.vitepress/DemoFrame.vue'`, `import ComponentPreview from '${prefix}.vitepress/theme/ComponentPreview.vue'`, `import ApiTable from '${prefix}.vitepress/theme/ApiTable.vue'`, `import InstallationBlock from '${prefix}.vitepress/theme/InstallationBlock.vue'`, `import CreditLink from '${prefix}.vitepress/theme/CreditLink.vue'`]
    const declarations = []
    const blocks = []
    const description = locale === 'zh'
      ? variant?.descriptionZh ?? parent.zh.description ?? parent.description
      : variant?.description ?? parent.description
    const title = variant?.title ?? (locale === 'zh' ? parent.zh.title ?? parent.title : parent.title)
    const docLines = [`# ${title}`, '', description, '']
    if (overview) {
      const variants = parent.entries.map(entry => ({
        id: entry.examples[0], slug: entry.slug, title: entry.title, path: `/${base}${entry.path.slice(1)}`,
        description: locale === 'zh' ? entry.descriptionZh : entry.description,
      }))
      const labels = {variants: copy.variants, preview: copy.preview, install: copy.install, api: copy.api}
      declarations.push(`const variants = ${literal(variants)}`, `const labels = ${literal(labels)}`)
      docLines.push(`## ${copy.variants}`, '',
        ...variants.map(item => `- [${item.title}](${new URL(`${item.path.slice(1)}.md`, siteURL)}) — ${item.description}`), '')
    }
    const showSharedCredit = !parent.sharedCredit
    let pageInstall = null
    let pageApi = null
    const sectionHead = (id, heading) => `<div id="${id}" class="beui-example-section">\n<h2 class="beui-section-title">${heading}</h2>`
    for (const [index, entry] of group.entries()) {
      const port = ports[entry.slug]
      if (!port) continue
      const file = new URL(`examples/${entry.slug}.vue`, docs)
      const demo = await standaloneExample(await readFile(file, 'utf8'), file)
      // Like upstream's usageFile: when the demo runs on preview-only plumbing (autoplay, pads),
      // `<slug>.usage.vue` is the plain composition the Usage tab shows instead.
      const usageFile = new URL(`examples/${entry.slug}.usage.vue`, docs)
      const usageSource = await readFile(usageFile, 'utf8').then(text => standaloneExample(text, usageFile), error => { if (error.code === 'ENOENT') return demo; throw error })
      const inNpm = publishedSlugs.has(entry.slug)
      let usage
      if (inNpm) {
        usage = npmUsage(usageSource, name => {
          const file = publishedFileOf(name)
          return file && releasedApi.read(file).props.some(prop => prop.name === 'sound')
        })
      } else {
        const copied = registryUsage(usageSource)
        usage = copied.source
        routes.get(entry.slug).usageFiles = copied.files
      }
      assertStandaloneUsage(usage, usageFile)
      const component = exports.get(port.name)
      // The CLI tab shows the command for this install slug and the import path of the copied file.
      const sourcePath = component ? component.href.slice(packageSource.href.length) : ''
      const installBlock = `<InstallationBlock import-name="${port.name}" install-slug="${entry.slug}"${inNpm ? '' : ' registry-only'}${sourcePath ? ` source-path="${sourcePath}"` : ''} />`
      const source = component ? await readFile(component, 'utf8') : demo
      const fileLabel = component ? fileURLToPath(component).split(/[\\/]/).pop() : `${port.name}.vue`
      imports.push(`import Demo${index} from '${prefix}examples/${entry.slug}.vue'`)
      declarations.push(`const usage${index} = ${literal(usage.trim())}`, `const source${index} = ${literal(source.replaceAll('\\r\\n', '\\n'))}`)
      const fallback = component ? fileURLToPath(component) : undefined
      const api = upstreamFile => {
        const {docs: apiDocsList, gaps} = apiDocs(upstreamFile, vueFileOf, fallback)
        if (gaps.length) apiGaps[`${entry.slug} (${upstreamFile})`] = gaps
        const publishedFallback = fallback && releasedApi.exists(fallback) ? fallback : undefined
        const published = inNpm
          ? apiDocs(upstreamFile, publishedFileOf, publishedFallback, releasedApi.read).docs
          : []
        return localizeDocs(apiDocsList).map(doc => {
          const released = new Set(published.find(item => item.displayName === doc.displayName)?.rows.map(row => row.name))
          return {...doc, rows: doc.rows.map(row => released.has(row.name) ? row : {...row, availability: copy.sourceOnly})}
        })
      }
      const appendItemMarkdown = docs => {
        if (group.length > 1) docLines.push(`## ${entry.title}`, '')
        const heading = group.length > 1 ? '###' : '##'
        docLines.push(`${heading} ${copy.install}`, '')
        if (inNpm) docLines.push(copy.npmUsage, '',
          '```sh', 'npm install beui-vue', '```', '',
          '```ts', "import 'beui-vue/style.css'", '```', '',
        )
        docLines.push(
          copy.registryUsage, '', '```sh', `npx shadcn-vue@latest add @beui-vue/${entry.slug}`, '```', '',
          '```ts', ...(sourcePath ? [copiedImport(port.name, sourcePath)] : []), copiedStyles, '```', '',
          `${heading} ${copy.usage}`, '', '```vue', usage.trim(), '```', '',
          `${heading} ${copy.api}`, '', apiMarkdown(docs, copy), '',
        )
      }
      const variants = regPage.examples?.filter(example => example.installSlug) ?? []
      const ownInstall = variants.some(example => example.installSlug === entry.slug)
      const regExamples = ownInstall ? variants.filter(example => example.installSlug === entry.slug) : regPage.examples ?? []
      if (!regExamples.length) {
        const docs = api(regPage.file)
        declarations.push(`const api${index} = ${literal(docs)}`)
        appendItemMarkdown(docs)
        blocks.push(`<section id="preview" class="beui-preview-section">
<h2 class="beui-sr-only">${copy.preview}</h2>
<ComponentPreview slug="${entry.slug}" source-file="${fileLabel}" title="${entry.title}" :usage="usage${index}" :source="source${index}"><DemoFrame><Demo${index} /></DemoFrame></ComponentPreview>
</section>`)
        pageInstall = installBlock
        pageApi = `api${index}`
        continue
      }
      const shareSource = regExamples.length > 1 && new Set(regExamples.map(example => example.file)).size === 1
      const itemApi = []
      const exampleBlocks = regExamples.map((example, exampleIndex) => {
        const key = `${index}_${exampleIndex}`
        const showApi = !shareSource || exampleIndex === regExamples.length - 1
        // A page that shows one example (a variant page) repeats neither its name nor its file
        // above the preview, as upstream's VariantPage; the page title already names it.
        const head = group.length === 1 && regExamples.length === 1
          ? `<h2 class="beui-sr-only">${copy.preview}</h2>`
          : `<div class="beui-example-head"><div class="beui-example-name"><h2 class="beui-example-title">${example.name}</h2>${isNewBadge(example) ? `<span class="beui-new-badge">${copy.newBadge}</span>` : ''}</div><code>${fileLabel}</code></div>`
        const parts = [`<section id="${example.slug}" class="beui-example">
${head}`]
        if (example.credit && showSharedCredit) {
          declarations.push(`const credit${key} = ${literal(creditOf(example.credit))}`)
          parts.push(`<CreditLink class="beui-example-credit" :credit="credit${key}" />`)
        }
        const variantAttr = regExamples.length > 1 || (expectedExamples(entry).length > 1) ? ` variant="${example.slug}"` : ''
        parts.push(`<div id="${example.slug}-preview" class="beui-example-preview">
<ComponentPreview slug="${entry.slug}" source-file="${fileLabel}" title="${example.name}" :usage="usage${index}" :source="source${index}"><DemoFrame${variantAttr}><Demo${index} /></DemoFrame></ComponentPreview>
</div>`)
        if (ownInstall) parts.push(`${sectionHead(`${example.slug}-install`, copy.install)}\n${installBlock}\n</div>`)
        if (showApi) {
          const docs = api(example.file)
          itemApi.push(...docs)
          declarations.push(`const api${key} = ${literal(docs)}`)
          parts.push(`<ApiTable id="${example.slug}-api-reference" heading="${copy.api}" :docs="api${key}" />`)
        }
        parts.push('</section>')
        return parts.join('\n')
      })
      appendItemMarkdown(itemApi)
      blocks.push(exampleBlocks.join('\n\n'))
      if (!ownInstall) pageInstall = installBlock
    }
    let body = `<div class="${regPage.examples?.length ? 'beui-examples' : 'beui-default-preview'}">\n\n${blocks.join('\n\n')}\n\n</div>`
    if (pageInstall) body += `\n\n<section id="install" class="beui-doc-section">
<h2 class="beui-section-title">${copy.install}</h2>
<p class="beui-section-description">${copy.installDescription}</p>
${pageInstall}
</section>`
    if (pageApi) body += `\n\n<ApiTable id="api-reference" heading="${copy.api}" :docs="${pageApi}" section />`
    const pageSlug = regPage.slug
    const seo = (variant ? variantMetadata.get(variant.slug)[locale] : searchCopy(pageSlug, locale)) ?? { title, description: copy.description(title) }
    const markdownFile = `${base}${path.slice(1)}.md`
    markdown[markdownFile] = docLines.join('\n').replaceAll('\r\n', '\n')
    const text = `---
title: ${JSON.stringify(seo.title)}
description: ${JSON.stringify(seo.description)}
componentPage: true
componentMarkdown: true
category: ${parent.category}
pagePath: ${JSON.stringify(parent.path)}
---

<script setup>
${imports.join('\n')}
${declarations.join('\n')}
</script>

${overview ? '<VariantOverview :variants="variants" :labels="labels" />' : body}
`
    const target = new URL(markdownFile, docs)
    await mkdir(new URL('./', target), {recursive: true})
    await writeFile(target, text)
  }

  for (const [path, group] of routeGroups) {
    const page = pages.find(item => item.path === path)
    for (const locale of ['zh', 'en']) {
      const base = locale === 'en' ? 'en/' : ''
      await componentDocument(path, base, page.split ? [] : group, page, locale)
      if (page.split) for (const [index, entry] of group.entries()) {
        const variant = page.entries[index]
        await componentDocument(variant.path, base, [entry], page, locale, variant)
      }
    }
  }
  await writeFile(new URL('.vitepress/catalog-data.json', docs), JSON.stringify({pages, sections}, null, 2) + '\n')
  // Incremental builds can still have VitePress inputs generated under the old paths.
  for (const path of aliases.keys()) for (const base of ['', 'en/']) {
    await unlink(new URL(`${base}${path.slice(1)}.md`, docs)).catch(error => { if (error.code !== 'ENOENT') throw error })
  }
  // Review lists: upstream props the Vue port lacks, and API descriptions still untranslated.
  await mkdir(new URL('.artifacts/', root), {recursive: true})
  await writeFile(new URL('.artifacts/component-markdown.json', root), JSON.stringify(markdown))
  await writeFile(new URL('.artifacts/api-gaps.json', root), JSON.stringify(apiGaps, null, 1) + '\n')
  await writeFile(new URL('.artifacts/api-zh-missing.json', root), JSON.stringify([...missingZh].sort(), null, 1) + '\n')
  if (Object.keys(apiGaps).length || missingZh.size) console.log(`API review: ${Object.keys(apiGaps).length} entries with upstream props missing in Vue, ${missingZh.size} untranslated descriptions (.artifacts/api-*.json)`)
  for (const section of sections) {
    for (const locale of ['zh', 'en']) {
      const base = locale === 'en' ? 'en/' : ''
      const copy = locale === 'en' ? section : section.zh
      const target = new URL(`./${base}${section.path.slice(1)}.md`, docs)
      await mkdir(new URL('./', target), { recursive: true })
      const seoTitle = sectionSeo[section.slug]?.[locale] ?? copy.name
      await writeFile(target, `---\ntitle: ${JSON.stringify(seoTitle)}\ndescription: ${JSON.stringify(copy.description)}\ncategoryPage: ${section.slug}\n---\n`)
    }
  }
  await writeFile(new URL('catalog.md', docs), '---\ntitle: 组件目录\ndescription: 浏览完整的 beui-vue 组件库，含在线 Vue 预览、TypeScript 示例与 API 参考。\ncategoryPage: all\n---\n')
  await mkdir(new URL('en/', docs), { recursive: true })
  await writeFile(new URL('en/catalog.md', docs), '---\ntitle: Component library\ndescription: Browse the complete beui-vue library, with live Vue previews, TypeScript examples and API references.\ncategoryPage: all\n---\n')
}
console.log(`${upstreamEntries.length} install targets at ${baseline.slice(0, 8)}: ${entries.length} ported, ${pending.length} pending`)
