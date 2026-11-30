<script setup lang="ts">
import { SoundProvider } from 'beui-vue'
import { onBeforeUnmount, onMounted, provide, readonly, shallowRef } from 'vue'
import { siteSoundKey } from './site-chrome'

const storageKey = 'beui-vue-site-sound'
const enabled = shallowRef(true)

function readPreference() {
  try {
    enabled.value = localStorage.getItem(storageKey) !== 'off'
  } catch {
    // The in-memory preference still works when storage is unavailable.
  }
}

function setEnabled(value: boolean) {
  enabled.value = value
  try {
    localStorage.setItem(storageKey, value ? 'on' : 'off')
  } catch {
    // Keep the choice for this visit.
  }
}

function onStorage(event: StorageEvent) {
  if (event.key === storageKey || event.key === null) readPreference()
}

provide(siteSoundKey, { enabled: readonly(enabled), setEnabled })
onMounted(() => {
  readPreference()
  window.addEventListener('storage', onStorage)
})
onBeforeUnmount(() => window.removeEventListener('storage', onStorage))
</script>

<template>
  <SoundProvider :enabled="enabled" :volume="enabled ? 1 : 0"><slot /></SoundProvider>
</template>
