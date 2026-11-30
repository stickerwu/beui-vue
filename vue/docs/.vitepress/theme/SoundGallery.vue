<script setup lang="ts">
import { defineAsyncComponent, type Component } from 'vue'
import { useLocale } from './i18n'
import InstallCommand from './InstallCommand.vue'

// Upstream's SoundGallery (components/app/docs/sound-gallery.tsx): the kit's install command,
// a hint about the keys, and every sound as a pad whose name links to its page.
const { t, href } = useLocale()
const modules = import.meta.glob<{ default: Component }>('../../examples/SoundBoard.vue')
const load = modules['../../examples/SoundBoard.vue']
const SoundBoard = load ? defineAsyncComponent(async () => (await load()).default) : undefined
</script>

<template>
  <section class="beui-sound-gallery">
    <InstallCommand :slugs="['sound-kit']" class="beui-sound-install" />
    <p class="beui-sound-hint">{{ t('Play them from the keys: 1 to 0, then letters A to Z.') }}</p>
    <component :is="SoundBoard" v-if="SoundBoard" class="beui-sound-board">
      <template #name="{ item }">
        <a class="beui-sound-name" :href="href(`/sounds/${item.slug}`)">{{ item.name }}</a>
      </template>
    </component>
  </section>
</template>
