<script setup lang="ts">
import type { Labels } from './shared'
import { citationTargetId } from './shared'

// A plain fragment link. A `Citations` list with a matching id prefix listens for its clicks, opens
// itself and lights the row; without one the browser jumps to the row as usual (`:target`).
defineProps<{ citationId: string, index: number, idPrefix: string, label?: string, labels?: Labels }>()
</script>

<template>
  <a :href="`#${citationTargetId(idPrefix, citationId)}`" class="cite" :aria-label="label ?? (labels?.viewCitation ?? 'View citation {index}').replace('{index}', String(index))">{{ index }}</a>
</template>

<style scoped>
/* A foreground tint, not --beui-muted: muted is the bubble colour, so a muted marker would vanish inside a soft bubble. */
.cite { display: inline-flex; min-width: 1rem; align-items: center; justify-content: center; margin-inline: .125rem; transform: translateY(-.125rem); border-radius: 9999px; background: color-mix(in oklab, var(--beui-foreground) 7%, transparent); padding: .125rem .25rem; font-size: 11px; font-weight: 500; line-height: 1; color: var(--beui-muted-foreground); text-decoration: none; outline: none; transition: color .15s, background-color .15s; }
.cite:hover { background: color-mix(in oklab, var(--beui-foreground) 12%, transparent); color: var(--beui-foreground); }
.cite:focus-visible { box-shadow: 0 0 0 2px var(--beui-ring); }
</style>
