import type { Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { demoTarget } from '../scripts/routes.mjs'

// CI downloads the built docs for this job. The build's registry carries the published
// locations, and the tracked catalog supplies the example IDs used by the frame selectors.
const docs = new URL('../docs/', import.meta.url)
const registryFile = process.env.BEUI_E2E_URL ? 'public/r/index.json' : '.vitepress/dist/r/index.json'
const { items } = JSON.parse(readFileSync(new URL(registryFile, docs), 'utf8')) as {
  items: { name: string; meta: { page: string } }[]
}
const { entries } = JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url), 'utf8')) as {
  entries: { slug: string; examples: { slug: string }[] }[]
}
const locations = new Map(items.map(item => [item.name, new URL(item.meta.page)]))
const examples = new Map(entries.map(entry => [entry.slug, entry.examples.map(example => example.slug)]))

function resolveDemo(slug: string) {
  const address = new URL(slug, 'http://localhost')
  const name = address.pathname.slice(1)
  const location = locations.get(name)
  const ids = examples.get(name)
  if (!location || !ids) throw Error(`Unknown demo: ${slug}`)
  return demoTarget({path: location.pathname, fragment: location.hash, examples: ids}, address.search, address.hash)
}

export function demoPath(slug: string): string {
  return resolveDemo(slug).url
}

export async function openDemo(page: Page, slug: string) {
  const {url, frame} = resolveDemo(slug)
  await page.goto(url, {waitUntil:'domcontentloaded'})
  const demo = page.locator(`${frame}[data-ready="true"]`)
  await demo.waitFor()
  return demo
}

/** The demo frame for one example on a page that shows each example in its own block. */
export function exampleFrame(page: Page, variant: string) {
  return page.locator(`.beui-demo[data-variant="${variant}"]`)
}
