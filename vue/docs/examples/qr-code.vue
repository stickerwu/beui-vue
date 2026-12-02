<script setup lang="ts">
import { Button, QrCode, Tabs, TabsList, TabsTrigger, type QrCodeVariant } from 'beui-vue'
import { shallowRef } from 'vue'

const VARIANTS: { value: QrCodeVariant, label: string }[] = [
  { value: 'swarm', label: 'Swarm' },
  { value: 'ripple', label: 'Ripple' },
  { value: 'scan', label: 'Scan' },
  { value: 'smoke', label: 'Smoke' },
]
const variant = shallowRef<QrCodeVariant>('swarm')
const shown = shallowRef(false)
</script>

<template>
  <div class="qr-demo">
    <Tabs v-model="variant" variant="pill">
      <TabsList aria-label="Arrival style" wrapper-class-name="variants">
        <TabsTrigger v-for="item in VARIANTS" :key="item.value" :value="item.value" class="variant">{{ item.label }}</TabsTrigger>
      </TabsList>
    </Tabs>
    <QrCode value="https://beui.dev" :shown="shown" :variant="variant" />
    <Button size="sm" :aria-pressed="shown" @click="shown = !shown">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <rect width="5" height="5" x="3" y="3" rx="1" />
        <rect width="5" height="5" x="16" y="3" rx="1" />
        <rect width="5" height="5" x="3" y="16" rx="1" />
        <path d="M21 16h-3a2 2 0 0 0-2 2v3" />
        <path d="M21 21v.01" />
        <path d="M12 7v3a2 2 0 0 1-2 2H7" />
        <path d="M3 12h.01" />
        <path d="M12 3h.01" />
        <path d="M12 16v.01" />
        <path d="M16 12h1" />
        <path d="M21 12v.01" />
        <path d="M12 21v-1" />
      </svg>
      {{ shown ? 'Hide code' : 'Show code' }}
    </Button>
  </div>
</template>

<style scoped>
.qr-demo { display: flex; width: 100%; box-sizing: border-box; flex-direction: column; align-items: center; gap: 1rem; padding: 1.5rem 1rem; }
.qr-demo :deep(.variants) { width: auto; }
.qr-demo :deep(.variant) { font-size: .75rem; line-height: 1rem; }
</style>
