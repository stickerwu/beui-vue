import { readFileSync } from 'node:fs'

export const siteURL = 'https://beui.stickerwu.net/'

export function componentRoutes(pages) {
  const entries = new Map(pages.flatMap(page => page.entries.map(entry => [entry.slug, entry])))
  const canonical = new Set(pages.flatMap(page => [page.path, ...page.entries.map(entry => entry.path)]))
  const aliases = new Map()
  function addAlias(path, entry) {
    // An old address can coincide with a real page (including a parent overview).
    if (canonical.has(path)) return
    const previous = aliases.get(path)
    if (previous && previous !== entry) throw Error(`Conflicting component alias: ${path}`)
    aliases.set(path, entry)
  }
  for (const page of pages) {
    for (const entry of page.entries) {
      addAlias(`/components/${entry.slug}`, entry)
      // Previously every family with several ported items used install slugs for child URLs.
      if (page.entries.length > 1) addAlias(`${page.path}/${entry.slug}`, entry)
    }
  }
  return {entries, canonical, aliases}
}

export function readComponentPages() {
  return JSON.parse(readFileSync(new URL('../docs/.vitepress/catalog-data.json', import.meta.url), 'utf8')).pages
}

export function demoTarget(entry, search = '', hash = '') {
  const requested = new URLSearchParams(search).get('variant') || hash.slice(1)
  const example = entry.examples.includes(requested) ? requested : entry.examples[0]
  return {
    url: entry.path + search + (hash || entry.fragment),
    frame: `#${example ? `${example}-preview` : 'preview'} .beui-demo`,
  }
}
