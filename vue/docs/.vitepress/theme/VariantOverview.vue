<script setup lang="ts">
import { onMounted, shallowRef } from 'vue'

defineProps<{
  variants: { id: string; title: string; path: string; description: string }[]
  labels: { variants: string; preview: string; install: string; api: string }
}>()

const search = shallowRef('')
onMounted(() => { search.value = location.search })
</script>

<template>
  <section aria-labelledby="variants-heading">
    <h2 id="variants-heading" class="beui-section-title">{{ labels.variants }}</h2>
    <ul class="beui-variant-list">
      <li v-for="variant in variants" :key="variant.id" class="beui-example">
        <h3 class="beui-example-title">
          <a :id="variant.id" :href="`${variant.path}${search}#${variant.id}`">{{ variant.title }}</a>
        </h3>
        <p class="beui-section-description">{{ variant.description }}</p>
        <ul class="beui-variant-links">
          <li v-for="[suffix, label] in [['preview', labels.preview], ['install', labels.install], ['api-reference', labels.api]]" :key="suffix">
            <a :id="`${variant.id}-${suffix}`" :href="`${variant.path}${search}#${variant.id}-${suffix}`">{{ label }}</a>
          </li>
        </ul>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.beui-variant-list, .beui-variant-links {
  list-style: none;
  padding: 0;
}
.beui-variant-list {
  display: grid;
  gap: 1.5rem;
  margin-block: 1rem 0;
}
.beui-variant-links {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem 1rem;
  margin-block: 0.5rem 0;
}
.beui-variant-list a {
  scroll-margin-top: 5rem;
  text-decoration: underline;
  text-underline-offset: 0.2em;
}
</style>
