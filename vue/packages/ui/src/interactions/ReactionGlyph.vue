<script setup lang="ts">
import type { Reaction } from './reaction-types'

/** Draws a reaction's icon: text for a string, an element for a component. Internal to `ReactionPicker`. */
defineProps<{ reaction: Reaction }>()
</script>

<template>
  <span v-if="typeof reaction.icon === 'string'" class="be-reaction-text">{{ reaction.icon }}</span>
  <component :is="reaction.icon" v-else-if="reaction.icon" />
</template>

<style scoped>
.be-reaction-text { display: inline-flex; width: 1.25rem; height: 1.25rem; align-items: center; justify-content: center; font-size: 1.25rem; line-height: 1; }
</style>
