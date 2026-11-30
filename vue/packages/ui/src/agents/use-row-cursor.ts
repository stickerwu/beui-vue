import { computed, shallowRef, watch } from 'vue'

/** Where the keyboard or the pointer last moved to: the row's id, stamped with the query it was placed under. */
type RowCursor = { id: string, query: string }

/**
 * The highlighted row of a list whose rows can change under it (the upstream `useRowCursor`).
 *
 * The active row is a computed, so it is resolved in the same tick as the rows: a key pressed right
 * after the list changes never acts on a row that has left it. The cursor holds the row's id, not
 * its position, and is stamped with the query: a new query drops it and the highlight returns to the
 * first row. A cursor whose row has left is cleared rather than ignored, so rows that come back
 * cannot revive it. `moveActive` steps from the row the cursor is really on and stops at the ends.
 */
export function useRowCursor(rows: () => readonly { id: string }[], query: () => string) {
  const cursor = shallowRef<RowCursor | null>(null)
  const cursorRow = computed(() => {
    const current = cursor.value
    if (!current || current.query !== query()) return -1
    return rows().findIndex(row => row.id === current.id)
  })
  watch(cursorRow, index => { if (index < 0 && cursor.value) cursor.value = null }, { flush: 'sync' })

  const activeIndex = computed(() => Math.max(cursorRow.value, 0))

  function moveTo(id: string | null) {
    cursor.value = id === null ? null : { id, query: query() }
  }

  function moveActive(direction: 1 | -1) {
    const live = rows()
    const last = live.length - 1
    if (last < 0) return
    const next = Math.min(Math.max(activeIndex.value + direction, 0), last)
    cursor.value = { id: live[next]!.id, query: query() }
  }

  return { activeIndex, moveTo, moveActive }
}
