<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vitepress'
import { useDismiss } from '../../../packages/ui/src/core/dismiss'
import Icon from './Icon.vue'
import { useLocale } from './i18n'

const OPEN_DELAY = 90
const CLOSE_DELAY = 140
const { label, links, currentPath, anotherOpen } = defineProps<{
  label: string
  links: { label: string; path: string }[]
  currentPath: string
  anotherOpen: boolean
}>()
const open = defineModel<boolean>('open', { required: true })
const { href } = useLocale()
const route = useRoute()
const root = useTemplateRef<HTMLElement>('root')
const trigger = useTemplateRef<HTMLButtonElement>('trigger')
const panel = useTemplateRef<HTMLUListElement>('panel')
const id = useId()
const isWithin = (path: string) => currentPath === path || currentPath.startsWith(`${path}/`)
const active = computed(() => links.some(link => isWithin(link.path)))
const hoverOpened = shallowRef(false)
let openTimer: number | undefined
let closeTimer: number | undefined

function cancelOpen() { window.clearTimeout(openTimer); openTimer = undefined }
function cancelClose() { window.clearTimeout(closeTimer); closeTimer = undefined }
function stopTimers() { cancelOpen(); cancelClose() }

function canHover(event: MouseEvent) {
  return (event as PointerEvent).pointerType === 'mouse' && window.matchMedia('(any-hover: hover) and (any-pointer: fine)').matches
}

function showFromHover() {
  openTimer = undefined
  hoverOpened.value = true
  open.value = true
}

function onTriggerEnter(event: PointerEvent) {
  if (!canHover(event)) return
  stopTimers()
  if (open.value) return
  if (anotherOpen) showFromHover()
  else openTimer = window.setTimeout(showFromHover, OPEN_DELAY)
}

function onLeave(event: PointerEvent) {
  if (event.pointerType !== 'mouse') return
  stopTimers()
  if (open.value) {
    closeTimer = window.setTimeout(() => {
      if (!panel.value?.contains(document.activeElement)) open.value = false
    }, CLOSE_DELAY)
  }
}

async function onTriggerClick(event: MouseEvent) {
  stopTimers()
  if (canHover(event)) {
    // The click lands after the same mouse already revealed the links.
    if (open.value && hoverOpened.value) { hoverOpened.value = false; return }
  }
  if (open.value) open.value = false
  else await show(event.detail === 0)
}

async function show(moveFocus: boolean) {
  stopTimers()
  hoverOpened.value = false
  open.value = true
  if (!moveFocus) return
  await nextTick()
  if (open.value) panel.value?.querySelector('a')?.focus({ preventScroll: true })
}

function dismiss(restoreFocus: boolean) {
  stopTimers()
  open.value = false
  if (restoreFocus && (document.activeElement === document.body || root.value?.contains(document.activeElement))) {
    trigger.value?.focus({ preventScroll: true })
  }
}

useDismiss(open, reason => dismiss(reason === 'escape'), root, { focusOutside: true })
watch(open, value => { if (!value) { stopTimers(); hoverOpened.value = false } })
watch(() => route.path, () => dismiss(false))
onBeforeUnmount(stopTimers)
</script>

<template>
  <div ref="root" class="beui-nav-group" @pointerleave="onLeave">
    <button ref="trigger" type="button" class="beui-nav-trigger" :class="{ 'is-active': active }"
      :aria-expanded="open" :aria-controls="id" @pointerenter="onTriggerEnter" @pointerleave="cancelOpen"
      @click="onTriggerClick" @keydown.down.prevent="show(true)">
      {{ label }} <Icon name="chevron-down" :size="12" />
    </button>
    <ul v-show="open" :id="id" ref="panel" class="beui-nav-panel" @pointerenter="cancelClose">
      <li v-for="link in links" :key="link.path">
        <a :href="href(link.path)" :class="{ 'is-active': isWithin(link.path) }"
          :aria-current="currentPath === link.path ? 'page' : undefined" @click="dismiss(false)">{{ link.label }}</a>
      </li>
    </ul>
  </div>
</template>
