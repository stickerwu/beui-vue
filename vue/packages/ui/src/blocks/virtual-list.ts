import { computed, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue'

/** One entry that is currently drawn: its position in the list, its offset from the top, and its height. */
export interface VirtualEntry {
  index: number
  start: number
  size: number
}

export interface FixedVirtualListOptions {
  /** Height of every entry, in order. Entries never measure themselves, so the list can compute offsets. */
  sizes: MaybeRefOrGetter<readonly number[]>
  /** The scrolling element. Scroll and size are tracked once it exists. */
  scroller: MaybeRefOrGetter<HTMLElement | null | undefined>
  /** Viewport height assumed while the scroller measures 0 tall (no layout yet), so the first render still holds rows. */
  fallbackHeight: MaybeRefOrGetter<number>
  /** Space before the first entry and after the last one. Default: 0 */
  padding?: number
  /** Entries drawn beyond each edge of the viewport. Default: 6 */
  overscan?: number
}

/**
 * Draws only the slice of a long list that is in view. Every entry has a known
 * height, so offsets are prefix sums and the visible range is a binary search,
 * with no measuring. The caller keeps the whole list for everything that has
 * to see every row (the cursor, Enter, the ids): this only decides which rows
 * become DOM.
 */
export function useFixedVirtualList(options: FixedVirtualListOptions) {
  const padding = options.padding ?? 0
  const overscan = options.overscan ?? 6
  const scrollTop = shallowRef(0)
  const measured = shallowRef(0)

  // starts[i] is where entry i begins; the last slot is where the entries end.
  const starts = computed(() => {
    const sizes = toValue(options.sizes)
    const out = new Array<number>(sizes.length + 1)
    let at = padding
    for (let i = 0; i < sizes.length; i++) {
      out[i] = at
      at += sizes[i]!
    }
    out[sizes.length] = at
    return out
  })
  const totalSize = computed(() => starts.value[starts.value.length - 1]! + padding)
  const viewport = computed(() => (measured.value > 0 ? measured.value : toValue(options.fallbackHeight)))

  /** The entry holding `offset`, or the last one past the end. */
  function entryAt(offset: number) {
    const bounds = starts.value
    let low = 0
    let high = bounds.length - 2
    while (low < high) {
      const mid = (low + high + 1) >> 1
      if (bounds[mid]! <= offset) low = mid
      else high = mid - 1
    }
    return Math.max(low, 0)
  }

  const entries = computed<VirtualEntry[]>(() => {
    const count = starts.value.length - 1
    if (count <= 0) return []
    const bounds = starts.value
    const first = Math.max(0, entryAt(scrollTop.value) - overscan)
    const last = Math.min(count - 1, entryAt(scrollTop.value + viewport.value) + overscan)
    const out: VirtualEntry[] = []
    for (let index = first; index <= last; index++) out.push({ index, start: bounds[index]!, size: bounds[index + 1]! - bounds[index]! })
    return out
  })

  function measure(element: HTMLElement) {
    scrollTop.value = element.scrollTop
    measured.value = element.clientHeight
  }

  watch(() => toValue(options.scroller), (element, _previous, onCleanup) => {
    if (!element) return
    measure(element)
    const onScroll = () => { scrollTop.value = element.scrollTop }
    element.addEventListener('scroll', onScroll, { passive: true })
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(() => measure(element))
    observer?.observe(element)
    onCleanup(() => {
      element.removeEventListener('scroll', onScroll)
      observer?.disconnect()
    })
  }, { immediate: true, flush: 'post' })

  function scrollToOffset(offset: number) {
    const element = toValue(options.scroller)
    if (!element) return
    element.scrollTop = offset
    scrollTop.value = element.scrollTop
  }

  /** Brings an entry into view with the least movement: nothing when it is already visible. */
  function scrollToIndex(index: number) {
    const element = toValue(options.scroller)
    const bounds = starts.value
    if (!element || index < 0 || index >= bounds.length - 1) return
    const top = element.scrollTop
    const height = element.clientHeight > 0 ? element.clientHeight : viewport.value
    const start = bounds[index]!
    const end = bounds[index + 1]!
    if (start < top) scrollToOffset(start)
    else if (end > top + height) scrollToOffset(end - height)
  }

  return { entries, totalSize, scrollToIndex, scrollToOffset }
}
