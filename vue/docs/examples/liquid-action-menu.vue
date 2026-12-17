<script setup lang="ts">
import { LiquidActionMenu, Toaster, toast, type LiquidActionItem } from 'beui-vue'
import { h, onBeforeUnmount, useId } from 'vue'
import { MenuIcon } from './menu-icons'

const toasterId = useId()
const actions: LiquidActionItem[] = [
  { id: 'upload', label: 'Upload file', icon: h(MenuIcon, { name: 'Upload' }), onSelect: () => toast('Upload started', { toasterId }) },
  { id: 'note', label: 'New note', icon: h(MenuIcon, { name: 'SquarePen' }), onSelect: () => toast('Note created', { toasterId }) },
  { id: 'share', label: 'Share link', icon: h(MenuIcon, { name: 'Link2' }), onSelect: () => toast.success('Link copied', { toasterId }) },
  { id: 'scan', label: 'Scan', icon: h(MenuIcon, { name: 'ScanLine' }), onSelect: () => toast('Scanner opened', { toasterId }) },
]

onBeforeUnmount(() => {
  for (const item of toast.getToasts()) if (item.toasterId === toasterId) toast.dismiss(item.id)
})
</script>

<template>
  <div class="liquid-menu-demo">
    <LiquidActionMenu :items="actions" />
    <Toaster :id="toasterId" position="top-center" />
  </div>
</template>

<style scoped>
.liquid-menu-demo { display: flex; box-sizing: border-box; width: 100%; min-height: 420px; align-items: flex-end; justify-content: center; padding-bottom: 4rem; }
</style>
