<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, provide, shallowRef, useTemplateRef, type Component } from 'vue'
import { previewVariantKey } from '../preview-variant'
import { autoplayKey } from '../../examples/use-autoplay'

const { demo } = defineProps<{ demo?: { slug: string; variant: string | null } }>()
const modules = import.meta.glob<{ default: Component }>('../../examples/*.vue')
const surface = useTemplateRef<HTMLElement>('surface')
const inView = shallowRef(false)
const focused = shallowRef(false)
let observer: IntersectionObserver | undefined

// A wall is for playing, not autoplay. Keep the page-level example pinned just like its docs.
provide(autoplayKey, shallowRef(false))
provide(previewVariantKey, demo?.variant ?? undefined)
const preview = computed(() => {
  const load = demo && modules[`../../examples/${demo.slug}.vue`]
  return load ? defineAsyncComponent(() => load().then(module => module.default)) : undefined
})

function onFocusOut(event: FocusEvent) {
  focused.value = event.relatedTarget instanceof Node && Boolean(surface.value?.contains(event.relatedTarget))
}

onMounted(() => {
  if (!surface.value) return
  if (typeof IntersectionObserver === 'undefined') { inView.value = true; return }
  observer = new IntersectionObserver(([entry]) => {
    inView.value = Boolean(entry?.isIntersecting)
  }, { rootMargin: '160px 0px' })
  observer.observe(surface.value)
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <div ref="surface" class="home-wall-live" @focusin="focused = true" @focusout="onFocusOut">
    <template v-if="inView || focused">
      <component :is="preview" v-if="demo && preview" />
      <slot v-else />
    </template>
  </div>
</template>
