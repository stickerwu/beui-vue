<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { BackToTop } from 'beui-vue'
import { useAutoplay } from './use-autoplay'

const scroller = useTemplateRef<HTMLElement>('scroller')
const { stage, on } = useAutoplay(() => {
  const box = scroller.value
  if (!box) return
  if (box.scrollTop > 120) stage.value?.querySelector('button')?.click()
  else box.scrollTo({ top: box.scrollHeight, behavior: 'smooth' })
}, 1800)
</script>

<template>
  <div ref="stage" v-on="on" class="scroll-demo">
    <div ref="scroller" class="scroll-feed" role="region" aria-label="Scroll preview" tabindex="0">
      <div v-for="row in 16" :key="row" class="scroll-item" aria-hidden="true">
        <span class="avatar" />
        <span class="lines"><i :style="{ width: (55 + ((row - 1) * 37) % 40) + '%' }" /><i /></span>
      </div>
    </div>
    <BackToTop sound :target="scroller" :threshold="120" style="position: absolute; right: .75rem; bottom: .75rem" />
  </div>
</template>

<style scoped>
.scroll-demo { position: relative; width: min(260px, 100%); }
.scroll-feed { height: 12rem; box-sizing: border-box; overflow-y: auto; scrollbar-width: none; padding: .75rem; border: 1px solid var(--beui-border); border-radius: 1rem; }
.scroll-item { display: flex; align-items: center; gap: .625rem; }
.scroll-item + .scroll-item { margin-top: .625rem; }
.avatar { width: 1.75rem; height: 1.75rem; border: 1px solid var(--beui-border); border-radius: 50%; }
.lines { flex: 1; display: grid; gap: .375rem; }
.lines i { height: .5rem; border-radius: 1rem; background: var(--beui-muted); }
.lines i + i { width: 33%; opacity: .6; }
</style>
