import type { CatalogPage } from './catalog'

export type Interaction = 'hover' | 'press' | 'drag' | 'type' | 'loading' | 'sound'
type Sample = 'magnetic' | 'like' | 'drag' | 'otp' | 'download' | 'rating' | 'crash' | 'wheel' | 'plinko'
/** `rows`: tile height in grid rows, as upstream's wall-picks.ts. */
type Pick = { category: string; slug: string; tags: Interaction[]; sample?: Sample; variant?: string; rows: 2 | 3 | 4 }

// The upstream wall's order, with install slugs for the variants ported to Vue.
const picks: Pick[] = [
  { category: 'motion', slug: 'before-after-slider', tags: ['drag'], rows: 3 },
  { category: 'motion', slug: 'button', variant: 'button-magnetic', sample: 'magnetic', tags: ['hover', 'press'], rows: 2 },
  { category: 'casino', slug: 'crash', variant: 'crash', sample: 'crash', tags: ['press', 'sound'], rows: 4 },
  { category: 'blocks', slug: 'bloom-menu', tags: ['press'], rows: 3 },
  { category: 'blocks', slug: 'otp-input', sample: 'otp', tags: ['type'], rows: 2 },
  // Upstream gives it 2 rows and scales the preview down; the Vue wall renders demos at full size.
  { category: 'blocks', slug: 'card-folder', tags: ['hover', 'press'], rows: 3 },
  { category: 'motion', slug: 'wheel-picker', sample: 'wheel', tags: ['drag', 'sound'], rows: 3 },
  { category: 'micro-interactions', slug: 'like-button', sample: 'like', tags: ['press', 'sound'], rows: 2 },
  { category: 'motion', slug: 'color-picker', tags: ['drag', 'press'], rows: 3 },
  { category: 'micro-interactions', slug: 'download-button', sample: 'download', tags: ['press', 'loading', 'sound'], rows: 2 },
  { category: 'blocks', slug: 'dynamic-island', tags: ['press', 'loading'], rows: 2 },
  { category: 'agents', slug: 'prompt-input', tags: ['type', 'loading'], rows: 4 },
  { category: 'blocks', slug: 'project-folder', tags: ['hover', 'press'], rows: 3 },
  { category: 'motion', slug: 'range-slider', variant: 'range-slider-wave', sample: 'drag', tags: ['drag', 'sound'], rows: 2 },
  { category: 'micro-interactions', slug: 'send-button', tags: ['press', 'loading', 'sound'], rows: 2 },
  { category: 'casino', slug: 'plinko', sample: 'plinko', tags: ['press', 'sound'], rows: 4 },
  { category: 'micro-interactions', slug: 'star-rating', sample: 'rating', tags: ['hover', 'press', 'sound'], rows: 2 },
  { category: 'motion', slug: 'bookshelf', tags: ['press', 'sound'], rows: 4 },
]

const keyOf = (page: { category: string; slug: string }) => `${page.category}/${page.slug}`

export function selectWallTiles(pages: readonly CatalogPage[]) {
  const byKey = new Map(pages.map(page => [keyOf(page), page]))
  // Upstream leads with up to two launches still inside their New window (isComponentNew).
  const recent = pages.filter(page => page.isNew)
    .sort((a, b) => (b.launchedAt ?? '').localeCompare(a.launchedAt ?? '')).slice(0, 2)
  const recentKeys = new Set(recent.map(keyOf))
  const recentTiles = recent.map(page => {
    const pick = picks.find(candidate => keyOf(candidate) === keyOf(page))
    const tags: Interaction[] = pick?.tags ?? (page.category === 'sounds' ? ['press', 'sound'] : [])
    // Show a newly launched page's own demo, not a curated variant from the same page.
    return { key: keyOf(page), page, path: page.path, title: undefined, demo: page.tile, tags, sample: undefined, rows: pick?.rows ?? 3, recent: true } as const
  })
  return [...recentTiles, ...picks.flatMap(pick => {
    const key = keyOf(pick)
    const page = byKey.get(key)
    if (!page || recentKeys.has(key)) return []
    const variant = pick.variant && page.entries.find(entry => entry.slug === pick.variant)
    if (pick.variant && !variant) return []
    return [{ key, page, path: variant ? variant.path : page.path, title: variant ? variant.title : undefined,
      demo: variant ? { slug: variant.slug, variant: null } : page.tile, tags: pick.tags, sample: pick.sample, rows: pick.rows, recent: false }]
  })]
}

export type WallTile = ReturnType<typeof selectWallTiles>[number]
