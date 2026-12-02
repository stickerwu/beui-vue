<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, provide, shallowRef, useTemplateRef, type Component } from 'vue'
import { previewVariantKey } from '../preview-variant'
import { autoplayKey } from '../../examples/use-autoplay'

/** `small` is a small control shown larger in its tile, as upstream's PreviewFit stageWidth/maxScale. */
const { demo, small = false } = defineProps<{ demo?: { slug: string; variant: string | null }; small?: boolean }>()
const modules = import.meta.glob<{ default: Component }>('../../examples/*.vue')
const surface = useTemplateRef<HTMLElement>('surface')
const stage = useTemplateRef<HTMLElement>('stage')
const inView = shallowRef(false)
const measured = shallowRef(false)
const fitScale = shallowRef(0.22)
let observer: IntersectionObserver | undefined
let resizeObserver: ResizeObserver | undefined

// Upstream PreviewFit: render the demo on a fixed desktop-like stage, then scale
// the stage to fit the tile. Small controls use a narrow stage and scale up.
const STAGE_WIDTH = 460
const SMALL_STAGE_WIDTH = 240
const MIN_SCALE = 0.22
const stageWidth = computed(() => (small ? SMALL_STAGE_WIDTH : STAGE_WIDTH))
const maxScale = computed(() => (small ? 1.35 : 0.9))
const scale = computed(() => Math.min(maxScale.value, fitScale.value))
const stageStyle = computed(() => ({ width: `${stageWidth.value}px`, transform: `scale(${scale.value})` }))

// A wall is for playing, not autoplay. Keep the page-level example pinned just like its docs.
provide(autoplayKey, shallowRef(false))
provide(previewVariantKey, demo?.variant ?? undefined)
const preview = computed(() => {
  const load = demo && modules[`../../examples/${demo.slug}.vue`]
  return load ? defineAsyncComponent(() => load().then(module => module.default)) : undefined
})

function measure() {
  const outer = surface.value
  const inner = stage.value
  if (!outer || !inner) return
  // clientWidth/offsetHeight are the pre-transform layout size, so measuring does
  // not read back the scale applied to the stage.
  const outerW = outer.clientWidth
  const outerH = outer.clientHeight
  const children = Array.from(inner.children) as HTMLElement[]
  const contentW = Math.max(inner.offsetWidth, inner.scrollWidth, ...children.map(child => Math.max(child.offsetWidth, child.scrollWidth)))
  const contentH = Math.max(inner.offsetHeight, inner.scrollHeight, ...children.map(child => Math.max(child.offsetHeight, child.scrollHeight)))
  if (!outerW || !outerH || !contentW || !contentH) return
  const fit = Math.min((outerW * 0.94) / contentW, (outerH * 0.94) / contentH)
  fitScale.value = Math.max(MIN_SCALE, fit)
  measured.value = true
  // The async demo mounts after the first measurement; watch it once it exists.
  for (const child of children) resizeObserver?.observe(child)
}

onMounted(() => {
  resizeObserver = new ResizeObserver(measure)
  if (surface.value) resizeObserver.observe(surface.value)
  if (stage.value) resizeObserver.observe(stage.value)
  measure()
  if (!surface.value) return
  if (typeof IntersectionObserver === 'undefined') { inView.value = true; return }
  observer = new IntersectionObserver(([entry]) => {
    if (!entry?.isIntersecting) return
    inView.value = true
    observer?.disconnect()
  }, { rootMargin: '200px 0px' })
  observer.observe(surface.value)
})
onBeforeUnmount(() => {
  observer?.disconnect()
  resizeObserver?.disconnect()
})
</script>

<template>
  <div ref="surface" class="home-wall-fit">
    <div ref="stage" class="home-wall-stage" :class="{ 'is-measured': measured }" :style="stageStyle">
      <template v-if="inView">
        <component :is="preview" v-if="demo && preview" />
        <slot v-else />
      </template>
    </div>
  </div>
</template>
