/** One drawn letter. The id stays with the letter for as long as the morphs keep it. */
export type Glyph = { id: number, char: string }

/** A string split into glyphs, plus how it got there from the string before. */
export type Morph = {
  text: string
  glyphs: Glyph[]
  nextId: number
  /** For each new glyph, the kept neighbour it travels in with. */
  enterAnchor: Map<number, number>
  /** For each leaving glyph, the kept neighbour it rides out with. */
  leaveAnchor: Map<number, number>
  /** Arrival order of new glyphs, left to right. */
  enterOrder: Map<number, number>
  /** Departure order of leaving glyphs, last letter first. */
  leaveOrder: Map<number, number>
}

/** Index pairs (old, new) of the longest common subsequence of two lists. */
function lcsPairs(a: string[], b: string[]): [number, number][] {
  const cols = b.length + 1
  const table = new Uint16Array((a.length + 1) * cols)
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      table[i * cols + j] = a[i] === b[j]
        ? table[(i + 1) * cols + j + 1] + 1
        : Math.max(table[(i + 1) * cols + j], table[i * cols + j + 1])
    }
  }
  const pairs: [number, number][] = []
  let i = 0
  let j = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      pairs.push([i, j])
      i++
      j++
    } else if (table[(i + 1) * cols + j] >= table[i * cols + j + 1]) i++
    else j++
  }
  return pairs
}

/** The nearest id in `ids` that is kept, searching one way first and then the other. */
function nearestKept(index: number, ids: number[], kept: Set<number>, forwardFirst: boolean) {
  const scan = (step: number) => {
    for (let k = index + step; k >= 0 && k < ids.length; k += step) {
      if (kept.has(ids[k])) return ids[k]
    }
    return undefined
  }
  return forwardFirst ? (scan(1) ?? scan(-1)) : (scan(-1) ?? scan(1))
}

export function firstMorph(text: string): Morph {
  const glyphs = Array.from(text, (char, id) => ({ id, char }))
  return { text, glyphs, nextId: glyphs.length, enterAnchor: new Map(), leaveAnchor: new Map(), enterOrder: new Map(), leaveOrder: new Map() }
}

/**
 * Pairs the old glyphs with the new string by their longest common subsequence: paired glyphs keep
 * their id (and their element), the rest leave or arrive, each tied to the nearest glyph that stays.
 */
export function nextMorph(previous: Morph, text: string): Morph {
  const chars = Array.from(text)
  const pairs = lcsPairs(previous.glyphs.map(glyph => glyph.char), chars)
  const reuse = new Map(pairs.map(([o, n]) => [n, previous.glyphs[o].id]))
  let nextId = previous.nextId
  const glyphs = chars.map((char, index) => ({ id: reuse.get(index) ?? nextId++, char }))

  const kept = new Set(reuse.values())
  const oldIds = previous.glyphs.map(glyph => glyph.id)
  const newIds = glyphs.map(glyph => glyph.id)
  const leaveAnchor = new Map<number, number>()
  oldIds.forEach((id, index) => {
    if (kept.has(id)) return
    const anchor = nearestKept(index, oldIds, kept, true)
    if (anchor !== undefined) leaveAnchor.set(id, anchor)
  })
  const enterAnchor = new Map<number, number>()
  newIds.forEach((id, index) => {
    if (kept.has(id)) return
    const anchor = nearestKept(index, newIds, kept, false)
    if (anchor !== undefined) enterAnchor.set(id, anchor)
  })
  const enterOrder = new Map(newIds.filter(id => !kept.has(id)).map((id, order) => [id, order]))
  const leaveOrder = new Map(oldIds.filter(id => !kept.has(id)).reverse().map((id, order) => [id, order]))
  return { text, glyphs, nextId, enterAnchor, leaveAnchor, enterOrder, leaveOrder }
}
