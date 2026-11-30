<script setup lang="ts">
import { ClickBurst } from 'beui-vue'
import { shallowRef } from 'vue'

const liked = shallowRef(false)
</script>

<template>
  <!-- Bursts from the click point, only when liking. -->
  <ClickBurst :enabled="!liked">
    <button type="button" class="like" :aria-pressed="liked" aria-label="Like" @click="liked = !liked">
      <svg class="like-icon" :class="{ 'like-icon-on': liked }" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5" />
      </svg>
    </button>
  </ClickBurst>
</template>

<style scoped>
.like { display: grid; width: 2.5rem; height: 2.5rem; place-items: center; padding: 0; border: 1px solid var(--beui-border); border-radius: 9999px; background: none; color: var(--beui-foreground); cursor: pointer; }
.like-icon { width: 1rem; height: 1rem; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.like-icon-on { fill: oklch(64.5% 0.246 16.439); stroke: oklch(64.5% 0.246 16.439); }
</style>
