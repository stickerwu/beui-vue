import data from '../catalog-data.json'
import pagesZh from './i18n/pages.zh.json'
import sectionsZh from './i18n/sections.zh.json'
import guidesZh from './i18n/guides.zh.json'
import summariesZh from './i18n/summaries.zh.json'

export interface CatalogEntry {
  slug: string
  title: string
  description: string
  descriptionZh: string | null
  category: string
  path: string
  fragment: string
  pagePath: string
}

export interface CatalogPage {
  slug: string
  title: string
  description: string
  /** The one-line summary under the page title (upstream lib/component-summaries.ts). */
  summary: string
  category: string
  path: string
  split: boolean
  isNew: boolean
  launchedAt: string | null
  relatedSlugs: string[]
  entries: CatalogEntry[]
  credit: CatalogCredit | null
  sharedCredit: boolean
  creditGroups: { credit: CatalogCredit; examples: string[] }[]
  guide: CatalogGuide | null
  updatedAt: string
  native: { description: string } | null
  /** The demo a home tile shows: beui.dev's page-level preview, else the first example. */
  tile: { slug: string; variant: string | null }
}

export interface CatalogCredit {
  name: string
  url: string
  avatar: string | null
}

/** Agent component guide (upstream lib/agent-guides.ts): composition tree and behaviour notes. */
export interface CatalogGuide {
  introduction: string
  composition: { description: string; tree: string }
  connections: { slug: string; name: string; description: string }[]
}

export interface CatalogSection {
  slug: string
  name: string
  path: string
  heading: string
  description: string
  /** Heading of the full list on the category page ("All animated components"). */
  allLabel: string
  /** The line under a gallery section's heading (Micro Interactions, Sounds). */
  subheading?: string
  entries: CatalogPage[]
}

export type Locale = 'zh' | 'en'

type PageCopy = Record<string, { title?: string; description?: string }>
type SectionCopy = Record<string, { name?: string; heading?: string; description?: string; allLabel?: string; subheading?: string }>

const pageCopy = pagesZh as PageCopy
const sectionCopy = sectionsZh as SectionCopy
const guideCopy = guidesZh as Record<string, Partial<CatalogGuide>>
const summaryCopy = summariesZh as Record<string, string>

/**
 * The catalog itself is written in English — it is the upstream beUI copy with
 * React replaced by Vue. Chinese descriptions and section names are a
 * translation layer, so the English locale renders the data untouched.
 */
export const pages: CatalogPage[] = data.pages
export const sections: CatalogSection[] = data.sections
export const entries = pages.flatMap(page => page.entries)

export function localizePage(page: CatalogPage, locale: Locale): CatalogPage {
  if (locale === 'en') return page
  const copy = pageCopy[page.slug]
  const guide = guideCopy[page.slug]
  // catalog.mjs fails the build when a ported page has no Chinese summary.
  return {
    ...page,
    title: copy?.title ?? page.title,
    description: copy?.description ?? page.description,
    summary: summaryCopy[page.slug] ?? page.summary,
    guide: page.guide && guide ? { ...page.guide, ...guide } : page.guide,
  }
}

export function localizeSection(section: CatalogSection, locale: Locale): CatalogSection {
  if (locale === 'en') return section
  const copy = sectionCopy[section.slug]
  if (!copy) return section
  return {
    ...section,
    name: copy.name ?? section.name,
    heading: copy.heading ?? section.heading,
    description: copy.description ?? section.description,
    allLabel: copy.allLabel ?? section.allLabel,
    subheading: copy.subheading ?? section.subheading,
    entries: section.entries.map(page => localizePage(page, locale)),
  }
}

// Overview pages that lead their list instead of sorting in with the items they cover
// (upstream PINNED_FIRST in lib/component-status.ts).
const PINNED_FIRST = new Set(['sound-kit'])
const englishTitles = new Map(pages.map(page => [page.slug, page.title]))

/**
 * Sidebar and pager order (upstream sidebarOrder): pinned overviews first, then
 * alphabetical by the English name, ignoring case. Both locales share the order, so
 * a page sits in the same place whichever language you read. New items keep their
 * badge in place.
 */
export function sidebarOrder<T extends { slug: string; title: string }>(items: readonly T[]): T[] {
  const nameOf = (item: T) => englishTitles.get(item.slug) ?? item.title
  return [...items].sort((a, b) =>
    Number(PINNED_FIRST.has(b.slug)) - Number(PINNED_FIRST.has(a.slug))
    || nameOf(a).localeCompare(nameOf(b), 'en', { sensitivity: 'base' }))
}

export function findPage(path: string) {
  const clean = catalogPath(path)
  return pages.find(page => page.path === clean || page.entries.some(entry => entry.path === clean))
}

export function catalogPath(path: string) {
  return stripLocale(decodeURI(path)).replace(/\.html$/, '').replace(/\/$/, '') || '/'
}

/** Strip the `/en` locale segment so a route can be matched against the catalog. */
export function stripLocale(path: string) {
  return path === '/en' || path === '/en/' ? '/' : path.replace(/^\/en(?=\/)/, '') || '/'
}
