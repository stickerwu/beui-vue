import type { CatalogPage } from './catalog'

export type Interaction = 'hover' | 'press' | 'drag' | 'type' | 'loading' | 'sound'
/** `rows`: tile height in grid rows, as upstream's wall-picks.ts. */
type Pick = { category: string; slug: string; tags: Interaction[]; variant?: string; rows: 2 | 3; small?: boolean }

// Upstream's wall order (components/app/landing/home/wall-picks.ts). `variant` is the
// Vue install slug for a page split into variants.
const picks: Pick[] = [
  { category: 'motion', slug: 'before-after-slider', tags: ['drag'], rows: 3 },
  { category: 'motion', slug: 'button', variant: 'button-magnetic', tags: ['hover'], rows: 2, small: true },
  { category: 'casino', slug: 'crash', variant: 'crash', tags: ['press', 'sound'], rows: 3 },
  { category: 'blocks', slug: 'bloom-menu', tags: ['press'], rows: 3 },
  { category: 'blocks', slug: 'otp-input', tags: ['type'], rows: 2 },
  { category: 'blocks', slug: 'card-folder', tags: ['hover', 'press'], rows: 2 },
  { category: 'motion', slug: 'wheel-picker', tags: ['drag', 'sound'], rows: 3 },
  { category: 'micro-interactions', slug: 'like-button', tags: ['press', 'sound'], rows: 2, small: true },
  { category: 'motion', slug: 'color-picker', tags: ['drag'], rows: 3 },
  { category: 'micro-interactions', slug: 'download-button', tags: ['press', 'loading', 'sound'], rows: 2, small: true },
  { category: 'blocks', slug: 'dynamic-island', tags: ['press', 'loading'], rows: 2 },
  { category: 'agents', slug: 'prompt-input', tags: ['type', 'loading'], rows: 2 },
  { category: 'blocks', slug: 'project-folder', tags: ['hover'], rows: 3 },
  { category: 'motion', slug: 'range-slider', variant: 'range-slider-wave', tags: ['drag', 'sound'], rows: 2 },
  { category: 'micro-interactions', slug: 'send-button', tags: ['press', 'loading', 'sound'], rows: 2, small: true },
  { category: 'casino', slug: 'plinko', tags: ['press', 'sound'], rows: 3 },
  { category: 'micro-interactions', slug: 'star-rating', tags: ['hover', 'press', 'sound'], rows: 2, small: true },
  { category: 'motion', slug: 'bookshelf', tags: ['press', 'sound'], rows: 3 },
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
    // Show a newly launched page's own demo, not a curated variant from the same page.
    return { key: keyOf(page), page, path: page.path, title: undefined, demo: page.tile, tags: pick?.tags ?? [], rows: pick?.rows ?? 3, small: pick?.small ?? false, recent: true } as const
  })
  return [...recentTiles, ...picks.flatMap(pick => {
    const key = keyOf(pick)
    const page = byKey.get(key)
    if (!page || recentKeys.has(key)) return []
    const variant = pick.variant && page.entries.find(entry => entry.slug === pick.variant)
    if (pick.variant && !variant) return []
    return [{ key, page, path: variant ? variant.path : page.path, title: variant ? variant.title : undefined,
      demo: variant ? { slug: variant.slug, variant: null } : page.tile, tags: pick.tags, rows: pick.rows, small: pick.small ?? false, recent: false }]
  })]
}

export type WallTile = ReturnType<typeof selectWallTiles>[number]
