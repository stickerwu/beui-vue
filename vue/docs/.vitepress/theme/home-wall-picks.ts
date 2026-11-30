import type { CatalogPage } from './catalog'

export type Interaction = 'hover' | 'press' | 'drag' | 'type' | 'loading' | 'sound'
type Sample = 'magnetic' | 'like' | 'drag' | 'otp' | 'download' | 'rating' | 'crash' | 'wheel' | 'plinko'
type Pick = { category: string; slug: string; tags: Interaction[]; sample?: Sample; variant?: string; wide?: boolean }

// The upstream wall's order, with install slugs for the variants ported to Vue.
const picks: Pick[] = [
  { category: 'motion', slug: 'before-after-slider', tags: ['drag'], wide: true },
  { category: 'motion', slug: 'button', variant: 'button-magnetic', sample: 'magnetic', tags: ['hover', 'press'] },
  { category: 'casino', slug: 'crash', variant: 'crash', sample: 'crash', tags: ['press', 'sound'], wide: true },
  { category: 'blocks', slug: 'bloom-menu', tags: ['press'] },
  { category: 'blocks', slug: 'otp-input', sample: 'otp', tags: ['type'] },
  { category: 'blocks', slug: 'card-folder', tags: ['hover', 'press'], wide: true },
  { category: 'motion', slug: 'wheel-picker', sample: 'wheel', tags: ['drag', 'sound'] },
  { category: 'micro-interactions', slug: 'like-button', sample: 'like', tags: ['press', 'sound'] },
  { category: 'motion', slug: 'color-picker', tags: ['drag', 'press'] },
  { category: 'micro-interactions', slug: 'download-button', sample: 'download', tags: ['press', 'loading', 'sound'] },
  { category: 'blocks', slug: 'dynamic-island', tags: ['press', 'loading'] },
  { category: 'agents', slug: 'prompt-input', tags: ['type', 'loading'], wide: true },
  { category: 'blocks', slug: 'project-folder', tags: ['hover', 'press'] },
  { category: 'motion', slug: 'range-slider', variant: 'range-slider-wave', sample: 'drag', tags: ['drag', 'sound'] },
  { category: 'micro-interactions', slug: 'send-button', tags: ['press', 'loading', 'sound'] },
  { category: 'casino', slug: 'plinko', sample: 'plinko', tags: ['press', 'sound'], wide: true },
  { category: 'micro-interactions', slug: 'star-rating', sample: 'rating', tags: ['hover', 'press', 'sound'] },
  { category: 'motion', slug: 'bookshelf', tags: ['press', 'sound'], wide: true },
]

const keyOf = (page: { category: string; slug: string }) => `${page.category}/${page.slug}`

export function selectWallTiles(pages: readonly CatalogPage[]) {
  const byKey = new Map(pages.map(page => [keyOf(page), page]))
  const recent = pages.filter(page => page.launchedAt)
    .sort((a, b) => (b.launchedAt ?? '').localeCompare(a.launchedAt ?? '')).slice(0, 2)
  const recentKeys = new Set(recent.map(keyOf))
  const recentTiles = recent.map(page => {
    const pick = picks.find(candidate => keyOf(candidate) === keyOf(page))
    const tags: Interaction[] = pick?.tags ?? (page.category === 'sounds' ? ['press', 'sound'] : [])
    // Show a newly launched page's own demo, not a curated variant from the same page.
    return { key: keyOf(page), page, path: page.path, title: undefined, demo: page.tile, tags, sample: undefined, wide: page.category !== 'sounds', recent: true } as const
  })
  return [...recentTiles, ...picks.flatMap(pick => {
    const key = keyOf(pick)
    const page = byKey.get(key)
    if (!page || recentKeys.has(key)) return []
    const variant = pick.variant && page.entries.find(entry => entry.slug === pick.variant)
    if (pick.variant && !variant) return []
    return [{ key, page, path: variant ? variant.path : page.path, title: variant ? variant.title : undefined,
      demo: variant ? { slug: variant.slug, variant: null } : page.tile, tags: pick.tags, sample: pick.sample, wide: pick.wide, recent: false }]
  })]
}

export type WallTile = ReturnType<typeof selectWallTiles>[number]
