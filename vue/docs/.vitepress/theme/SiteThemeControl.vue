<script setup lang="ts">
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from 'beui-vue'
import { computed, onBeforeUnmount, onMounted, shallowRef, watch } from 'vue'
import { useData, useRoute } from 'vitepress'
import Icon from './Icon.vue'
import { useLocale } from './i18n'

const choices = [
  { value: 'light', label: 'Light theme', icon: 'sun' },
  { value: 'dark', label: 'Dark theme', icon: 'moon' },
  { value: 'auto', label: 'System theme', icon: 'monitor' },
] as const

type Preference = (typeof choices)[number]['value']
const appearanceKey = 'vitepress-theme-appearance'
const { isDark } = useData()
const { t } = useLocale()
const route = useRoute()
const preference = shallowRef<Preference>('dark')
const open = shallowRef(false)
const current = computed(() => choices.find(choice => choice.value === preference.value) ?? choices[1])
let system: MediaQueryList | undefined
let useStorage = true

function updateWithoutStorage() {
  if (!useStorage) isDark.value = preference.value === 'dark' || (preference.value === 'auto' && Boolean(system?.matches))
}

function readPreference() {
  try {
    const stored = localStorage.getItem(appearanceKey)
    preference.value = stored === 'light' || stored === 'auto' ? stored : 'dark'
  } catch {
    useStorage = false
    updateWithoutStorage()
  }
}

function setPreference(value: string) {
  if (value !== 'light' && value !== 'dark' && value !== 'auto') return
  preference.value = value
  try {
    const oldValue = localStorage.getItem(appearanceKey)
    localStorage.setItem(appearanceKey, value)
    // Notify the VitePress useDark storage binding in this document too.
    window.dispatchEvent(new StorageEvent('storage', { key: appearanceKey, oldValue, newValue: value, storageArea: localStorage }))
    useStorage = true
  } catch {
    useStorage = false
    updateWithoutStorage()
  }
}

function onStorage(event: StorageEvent) {
  if (event.key === appearanceKey || event.key === null) readPreference()
}

watch(() => route.path, () => { open.value = false })
onMounted(() => {
  system = window.matchMedia('(prefers-color-scheme: dark)')
  readPreference()
  system.addEventListener('change', updateWithoutStorage)
  window.addEventListener('storage', onStorage)
})
onBeforeUnmount(() => {
  system?.removeEventListener('change', updateWithoutStorage)
  window.removeEventListener('storage', onStorage)
})
</script>

<template>
  <DropdownMenu v-model:open="open">
    <DropdownMenuTrigger>
      <button type="button" class="beui-header-icon" :aria-label="t('Color theme')" :title="t(current.label)">
        <Icon :name="current.icon" :size="17" />
      </button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end">
      <DropdownMenuRadioGroup :value="preference" @update:value="setPreference">
        <DropdownMenuRadioItem v-for="choice in choices" :key="choice.value" :value="choice.value" close-on-select :text-value="t(choice.label)">
          <Icon :name="choice.icon" /> {{ t(choice.label) }}
        </DropdownMenuRadioItem>
      </DropdownMenuRadioGroup>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
