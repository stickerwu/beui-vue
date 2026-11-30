/** The storage key `recent` uses when it is `true` rather than a string. */
export const RECENT_KEY = 'beui-command-palette-recent'

/** Recent command ids, newest first. Storage can be blocked, missing (server) or hold junk. */
export function readRecent(key: string): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : []
  } catch {
    return []
  }
}

export function writeRecent(key: string, ids: readonly string[]) {
  try {
    if (ids.length) localStorage.setItem(key, JSON.stringify(ids))
    else localStorage.removeItem(key)
  } catch {
    // Storage blocked (private mode, quota): recents just don't persist.
  }
}
