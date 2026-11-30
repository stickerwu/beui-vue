import { searchCommands, type SearchableCommand } from '../../../packages/ui/src/blocks/command-search'

const hasHan = /\p{Script=Han}/u
const words = /[\p{L}\p{N}\p{M}]+/gu
const scripts = /\p{Script=Han}+|[^\p{Script=Han}]+/gu
const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('zh', { granularity: 'word' }) : undefined

type SiteSearchItem = SearchableCommand & { description?: string }

export function matchSiteSearch<T extends SiteSearchItem>(items: T[], query: string): T[] {
  // Let the palette handle non-Chinese queries unchanged, including exact/alias ranking and recents.
  if (!hasHan.test(query)) return items
  const chunks = query.normalize('NFKC').match(scripts) ?? []
  const chinese = chunks.filter(chunk => hasHan.test(chunk))
  const latin = chunks.filter(chunk => !hasHan.test(chunk)).flatMap(chunk => chunk.match(words) ?? []).join(' ')
  const terms = chinese.map(phrase => ({
    phrase,
    parts: Array.from(segmenter?.segment(phrase) ?? []).filter(part => part.isWordLike).map(part => part.segment),
  }))
  const hits = items.flatMap(item => {
    const label = item.label.normalize('NFKC')
    const text = [label, item.group, item.description, ...(item.keywords ?? [])].join(' ').normalize('NFKC')
    let score = 0
    for (const { phrase, parts } of terms) {
      if (label === phrase) score += 4
      else if (label.includes(phrase)) score += 3
      else if (text.includes(phrase)) score += 2
      else if (parts.length > 1 && parts.every(part => text.includes(part))) score += 1
      else return []
    }
    return [{ item, score }]
  }).sort((a, b) => b.score - a.score).map(hit => hit.item)
  const matches = latin ? searchCommands(hits.map(item => ({
    ...item,
    keywords: [item.description ?? '', ...(item.keywords ?? [])],
  })), latin) : hits

  // The palette still owns its query and filtering. Temporary exact aliases pass its word
  // matcher for these site matches, even when the Chinese text used no spaces.
  const aliases = query.normalize('NFKD').match(words) ?? []
  return matches.map(item => ({ ...item, keywords: aliases }))
}
