<script setup lang="ts">
import { shallowRef } from 'vue'
import { TextMorph } from 'beui-vue'

const saved = shallowRef(false)
</script>

<template>
  <button type="button" class="save" @click="saved = !saved">
    <TextMorph>{{ saved ? 'Saved' : 'Save changes' }}</TextMorph>
  </button>
</template>

<style scoped>
.save { border: 0; background: none; padding: 0; color: inherit; font: inherit; font-size: .875rem; font-weight: 500; cursor: pointer; }
</style>
