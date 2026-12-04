import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { CfWorkerJsonSchemaValidator } from '@modelcontextprotocol/sdk/validation/cfworker'
import { z } from 'zod'
import manifest from '../package.json' with { type: 'json' }
import { catalogNotes, categoryList, guidanceFor, starterSlugList } from './catalog.js'
import { base, getIndex, getItem, installCommand, PACKAGE_MANAGERS, validSlug, type Env, type IndexItem, type RegistryItem } from './registry.js'

const json = (value: unknown) => ({ content: [{ type: 'text' as const, text: JSON.stringify(value, null, 2) }] })
const error = (message: string) => ({ isError: true, content: [{ type: 'text' as const, text: message }] })

const primaryCategory = (item: IndexItem) => item.categories?.[0] ?? 'motion'

const summary = (item: IndexItem) => ({
  slug: item.name,
  name: item.title,
  category: primaryCategory(item),
  description: item.description,
  page_url: item.meta?.page,
})

function componentUsage(item: RegistryItem) {
  // Older registry builds put .ts on named imports, which TypeScript rejects by default.
  const docs = item.docs?.replace(/^(Use it with: import \{[^\r\n]+\} from '[^'\r\n]+)\.ts'(?=\r?$)/m, "$1'")
  const guidance = guidanceFor(item.name)
  const example = guidance?.example ? `Example:\n${guidance.example}` : undefined
  return [docs, catalogNotes(primaryCategory(item)), guidance?.notes, example].filter(Boolean).join('\n\n') || undefined
}

/** Relevance of one item to a query: every word must match somewhere; name and title matches rank first. */
function score(item: IndexItem, query: string) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return 0
  const slug = item.name.toLowerCase()
  const title = item.title.toLowerCase()
  const description = item.description.toLowerCase()
  const category = (item.categories ?? []).join(' ').toLowerCase()
  const keywords = guidanceFor(item.name)?.keywords ?? ''
  const whole = words.join(' ')
  if (slug === whole.replace(/\s+/g, '-') || title === whole) return 1000
  let total = 0
  for (const word of words) {
    if (slug.includes(word) || title.includes(word)) total += 60
    else if (keywords.includes(word)) total += 30
    else if (description.includes(word)) total += 20
    else if (category.includes(word)) total += 10
    else return 0
  }
  return total
}

export function createServer(env: Env) {
  const server = new McpServer({ name: 'beui-vue', version: manifest.version }, { jsonSchemaValidator: new CfWorkerJsonSchemaValidator() })

  server.registerTool('list_components', {
    description: `List beui-vue install items, including Vue 3 components and Web Audio sounds. Optionally filter by category: ${categoryList}.`,
    inputSchema: { category: z.string().optional().describe(`Category to filter by: ${categoryList}. Omit to list all install items.`) },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }, async ({ category }) => {
    try {
      const { items } = await getIndex(env)
      return json(items.filter(item => !category || item.categories?.includes(category)).map(summary))
    } catch (cause) {
      return error(`Failed to list components: ${(cause as Error).message}`)
    }
  })

  server.registerTool('search_components', {
    description: 'Search beui-vue components and sounds by install slug, name, description, category or related keywords. Best matches first.',
    inputSchema: { query: z.string().min(1).max(100).describe("Search term, e.g. 'bottom sheet', 'like button', 'tap sound', 'voice note' or 'wave reveal'.") },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }, async ({ query }) => {
    try {
      const { items } = await getIndex(env)
      const ranked = items.map(item => ({ item, value: score(item, query) })).filter(entry => entry.value > 0).sort((a, b) => b.value - a.value)
      return json(ranked.slice(0, 25).map(entry => summary(entry.item)))
    } catch (cause) {
      return error(`Search failed: ${(cause as Error).message}`)
    }
  })

  server.registerTool('get_component', {
    description: 'Get a beui-vue component or sound by install slug. Returns its description, npm dependencies, every source file (path, target and contents), usage with import syntax and examples where available, and the install command.',
    inputSchema: { slug: z.string().describe(`Install slug from list_components or search_components, e.g. button-base, ${starterSlugList}.`) },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }, async ({ slug }) => {
    try {
      const item = await getItem(env, slug)
      return json({
        slug: item.name,
        name: item.title,
        description: item.description,
        category: primaryCategory(item),
        page_url: item.meta?.page,
        registry_url: `${base(env)}/r/${item.name}.json`,
        dependencies: item.dependencies ?? [],
        install: installCommand(item.name, 'npm'),
        usage: componentUsage(item),
        files: item.files.map(file => ({ path: file.path, target: file.target ?? file.path, content: file.content })),
      })
    } catch (cause) {
      return error(`Could not load component "${slug}": ${(cause as Error).message}`)
    }
  })

  server.registerTool('get_install_command', {
    description: 'Get the shadcn-vue CLI command to install a beui-vue component or sound, for a package manager. Run it in a project set up with shadcn-vue.',
    inputSchema: {
      slug: z.string().describe(`Install slug from list_components or search_components, e.g. command-palette, ${starterSlugList}.`),
      packageManager: z.enum(['bun', 'npm', 'pnpm', 'yarn']).default('npm').describe('Package manager. Defaults to npm.'),
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }, async ({ slug, packageManager }) => {
    if (!validSlug(slug)) return error('A slug is lowercase letters, digits and dashes, e.g. "button-base".')
    return json({
      slug,
      packageManager,
      command: installCommand(slug, packageManager),
      url: `${base(env)}/r/${slug}.json`,
      all: PACKAGE_MANAGERS.map(each => ({ packageManager: each, command: installCommand(slug, each) })),
    })
  })

  return server
}
