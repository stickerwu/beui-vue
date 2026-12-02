// Run against a local Worker by default, or pass a deployed MCP URL.
import assert from 'node:assert/strict'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import manifest from '../package.json' with { type: 'json' }

const url = new URL(process.argv[2] ?? 'http://127.0.0.1:8787/mcp')
const client = new Client({ name: 'beui-vue-smoke', version: '0.0.0' })
const categories = ['motion', 'blocks', 'agents', 'charts', 'casino', 'micro-interactions', 'sounds']

async function call(name, args) {
  const result = await client.callTool({ name, arguments: args })
  assert.equal(result.content.length, 1, name)
  const [content] = result.content
  assert.equal(content.type, 'text', name)
  return { isError: result.isError === true, text: content.text }
}

async function read(name, args) {
  const result = await call(name, args)
  assert.equal(result.isError, false, `${name}: ${result.text.slice(0, 250)}`)
  return JSON.parse(result.text)
}

async function expectError(name, args, message) {
  const result = await call(name, args)
  assert.equal(result.isError, true, name)
  assert.match(result.text, message)
}

try {
  await client.connect(new StreamableHTTPClientTransport(url))
  assert.deepEqual(client.getServerVersion(), { name: 'beui-vue', version: manifest.version })
  const { tools } = await client.listTools()
  assert.deepEqual(tools.map(tool => tool.name).sort(), [
    'get_component', 'get_install_command', 'list_components', 'search_components',
  ])
  assert.ok(tools.every(tool => tool.annotations?.readOnlyHint === true))
  const listTool = tools.find(tool => tool.name === 'list_components')
  for (const category of categories) assert.ok(listTool.description.includes(category), category)

  const all = await read('list_components', {})
  assert.deepEqual([...new Set(all.map(item => item.category))].sort(), [...categories].sort())
  for (const category of categories) {
    const filtered = await read('list_components', { category })
    assert.ok(filtered.length > 0, category)
    assert.deepEqual(filtered.map(item => item.slug), all.filter(item => item.category === category).map(item => item.slug))
  }
  assert.deepEqual(await read('list_components', { category: 'unknown-category' }), [])

  for (const [query, slug] of [
    ['bottom sheet', 'bottom-sheet'],
    ['like button', 'like-button'],
    ['tap sound', 'tap-sound'],
    ['voice note', 'voice-note'],
    ['wave reveal', 'wave-reveal'],
    ['microphone', 'voice-note'],
    ['token usage', 'context-meter'],
    ['context window', 'context-meter'],
  ]) {
    const found = await read('search_components', { query })
    assert.equal(found[0]?.slug, slug, query)
  }
  assert.deepEqual(await read('search_components', { query: 'no-result-7251fe' }), [])

  for (const [slug, category, file, importName, source, example] of [
    ['button-base', 'motion', 'ButtonBase.vue', 'ButtonBase', /<script setup/],
    ['like-button', 'micro-interactions', 'interactions/LikeButton.vue', 'LikeButton', /<script setup/, /<LikeButton/],
    ['voice-note', 'agents', 'agents/VoiceNote.vue', 'VoiceNote', /<script setup/, /@record-start/],
    ['context-meter', 'agents', 'agents/ContextMeter.vue', 'ContextMeter', /<script setup/, /:on-compact="compact"/],
    ['wave-reveal', 'motion', 'effects/WaveReveal.vue', 'WaveReveal', /<script setup/, /#revealedContent/],
    ['tap-sound', 'sounds', 'sounds/tap.ts', '{ tapSound }', /export const tapSound\b/, /useSound\(tapSound\)/],
    ['confetti', 'micro-interactions', 'interactions/confetti.ts', '{ confetti }', /export function confetti\b/, /@click="confetti\(\)"/],
  ]) {
    const item = await read('get_component', { slug })
    const target = `components/beui/${file}`
    assert.equal(item.slug, slug)
    assert.equal(item.category, category, slug)
    assert.equal(new URL(item.registry_url).pathname, `/r/${slug}.json`)
    assert.equal(item.install, `npx shadcn-vue@latest add @beui-vue/${slug}`)
    const installed = item.files.find(entry => entry.path === target)
    assert.equal(installed?.target, target, slug)
    assert.match(installed.content, source, slug)
    const importTarget = target.replace(/\.ts$/, '')
    assert.equal(item.usage.split(/\r?\n/, 1)[0], `Use it with: import ${importName} from '@/${importTarget}'`, slug)
    assert.ok(item.usage.includes("import '@/components/beui/styles.css'"), slug)
    if (example) assert.match(item.usage, example, slug)
  }

  const defaultInstall = await read('get_install_command', { slug: 'tap-sound' })
  assert.equal(defaultInstall.packageManager, 'npm')
  assert.equal(defaultInstall.command, 'npx shadcn-vue@latest add @beui-vue/tap-sound')
  assert.equal(new URL(defaultInstall.url).pathname, '/r/tap-sound.json')
  const prefixes = { bun: 'bunx --bun', npm: 'npx', pnpm: 'pnpm dlx', yarn: 'yarn dlx' }
  const allCommands = Object.entries(prefixes).map(([packageManager, prefix]) => ({
    packageManager, command: `${prefix} shadcn-vue@latest add @beui-vue/wave-reveal`,
  }))
  for (const expected of allCommands) {
    const install = await read('get_install_command', { slug: 'wave-reveal', packageManager: expected.packageManager })
    assert.equal(install.packageManager, expected.packageManager)
    assert.equal(install.command, expected.command)
    assert.deepEqual(install.all, allCommands)
  }

  await expectError('get_component', { slug: '../etc' }, /A slug is lowercase/)
  await expectError('get_component', { slug: 'no-such-component-7251fe' }, /Could not load component.*no-such-component-7251fe/)
  await expectError('get_install_command', { slug: '../etc' }, /A slug is lowercase/)
  await expectError('get_install_command', { slug: 'tap-sound', packageManager: 'invalid' }, /packageManager/)

  const landing = await fetch(url)
  assert.equal(landing.status, 200)
  const copy = await landing.text()
  for (const term of [...categories, 'like-button', 'tap-sound', 'voice-note', 'wave-reveal']) {
    assert.ok(copy.includes(term), `Missing from landing: ${term}`)
  }
  console.log(`MCP smoke passed: ${all.length} install items, ${categories.length} categories, 4 read-only tools.`)
} finally {
  await client.close()
}
