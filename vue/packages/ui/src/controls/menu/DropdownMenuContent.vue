<script setup lang="ts">
import { AnimatePresence } from 'motion-v'
import { useDismiss } from '../../core/dismiss'
import MenuPanel from './MenuPanel.vue'
import { useRoot, type Align } from './menu-shared'

defineOptions({ inheritAttrs: false })
withDefaults(defineProps<{
  /** Preferred side. Flips when the viewport has no room. Default "bottom". */
  side?: 'top' | 'bottom'
  /** Default "start". */
  align?: Align
  /** Gap between trigger and menu in px. Default 6. */
  sideOffset?: number
}>(), { side: 'bottom', align: 'start', sideOffset: 6 })

const root = useRoot('DropdownMenuContent')
// Escape and Tab are keys, so the menu goes at once; a press outside lets it fold away.
function closeFromKey() { root.setOpen(false, 'first', true) }
// Inside is the trigger and every panel of this menu (submenus teleport out
// of the root panel). Escape reaches the menu only while it is the innermost
// open layer, so a menu inside a drawer closes and the drawer stays.
useDismiss(root.open, reason => root.setOpen(false, 'first', reason === 'escape'), null, {
  ignore: target => Boolean(root.triggerEl.value?.contains(target)) || Boolean(target.closest(`[data-menu-root="${CSS.escape(root.menuId)}"]`)),
})
</script>

<template>
  <Teleport v-if="root.mounted.value" to="body">
    <!-- `custom` is the instant flag: an exiting panel reads it from here, so a key closes the menu at once. -->
    <AnimatePresence :custom="root.instant.value">
      <MenuPanel
        v-if="root.open.value" key="panel" v-bind="$attrs" :id="root.menuId" :anchor="root.triggerEl.value" :side="side" :align="align" :side-offset="sideOffset"
        :focus="root.focusTarget.value" :instant="root.instant.value" :labelled-by="root.triggerEl.value?.id ?? root.triggerId" @close="closeFromKey"
      ><slot /></MenuPanel>
    </AnimatePresence>
  </Teleport>
</template>
