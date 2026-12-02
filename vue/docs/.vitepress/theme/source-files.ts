import { withBase } from 'vitepress'

/** One file of an install slug, named by a fingerprint of its path and content. */
export interface SourceRef { path: string; hash: string; lines: number }
/** What `/source/items/<slug>.json` holds: the files a slug installs, the component's own first. */
export interface SourceItem { selected: string; files: SourceRef[] }
export interface SourceFile { path: string; code: string }

// One request per file for the whole session: a file shared by many components
// (core/motion.ts, theme.css) is fetched once however many pages show it.
const items = new Map<string, Promise<SourceItem>>()
const files = new Map<string, Promise<SourceFile | undefined>>()

async function json<T>(path: string): Promise<T> {
  const response = await fetch(withBase(path))
  if (!response.ok) throw new Error(`${path}: ${response.status}`)
  return response.json() as Promise<T>
}

export function loadSourceItem(slug: string): Promise<SourceItem> {
  let pending = items.get(slug)
  if (!pending) {
    pending = json<SourceItem>(`/source/items/${slug}.json`)
    // A failed request may succeed later (offline, a deploy in progress).
    pending.catch(() => items.delete(slug))
    items.set(slug, pending)
  }
  return pending
}

export function loadSourceFile(hash: string): Promise<SourceFile | undefined> {
  let pending = files.get(hash)
  if (!pending) {
    pending = json<SourceFile>(`/source/files/${hash}.json`)
    pending.catch(() => files.delete(hash))
    files.set(hash, pending)
  }
  return pending
}
