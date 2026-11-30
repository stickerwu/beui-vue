<script setup lang="ts">
import { AnimatedToastStack, ButtonBase, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, useAnimatedToastStack } from 'beui-vue'
import { computed } from 'vue'
import { useLocale } from '../i18n'

const { isZh } = useLocale()
const { toasts, showToast, dismissToast, clearToasts, pause, resume } = useAnimatedToastStack({ defaultDuration: 4000, limit: 3 })
const labels = computed(() => isZh.value ? { dismiss: '关闭通知', region: '通知', more: '另有 {count} 条' } : undefined)
function notify() { showToast({ title: isZh.value ? '主题预览通知' : 'Theme preview notification', status: 'success' }) }
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger><ButtonBase variant="outline">{{ isZh ? '预览菜单' : 'Preview menu' }}</ButtonBase></DropdownMenuTrigger>
    <DropdownMenuContent :aria-label="isZh ? '预览操作' : 'Preview actions'">
      <DropdownMenuItem @select="notify">{{ isZh ? '显示通知' : 'Show notification' }}</DropdownMenuItem>
      <DropdownMenuItem :disabled="toasts.length === 0" @select="clearToasts">{{ isZh ? '清空通知' : 'Clear notifications' }}</DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
  <AnimatedToastStack :toasts="toasts" placement="fixed" :labels="labels" @dismiss="dismissToast" @pause="pause" @resume="resume" />
</template>
