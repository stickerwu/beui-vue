<script setup lang="ts">
import { AnimatePresence, motion } from 'motion-v'
import { computed, provide, shallowRef, useTemplateRef } from 'vue'
import { morphSpring } from '../../core/motion'
import PresenceGate from '../../layout/PresenceGate.vue'
import { morphActiveKey, useMorphSelectContext } from './select-context'
import MorphRegistrar from './MorphRegistrar.vue'
import { useChoiceListbox } from './use-listbox'

// Opened or closed from the keyboard: no motion at all.
const INSTANT = { duration: 0 } as const
// The open panel is rounded-2xl, the radius every floating list in the library uses.
const PANEL_RADIUS = 16
const LIST = { hidden: {}, show: { transition: { staggerChildren: 0.035, delayChildren: 0.08 } } }

defineSlots<{ default?: () => unknown }>()

const ctx = useMorphSelectContext('MorphSelectContent')
const label = computed(() => ctx.labelFor(ctx.value.value))
const list = useTemplateRef<{ $el: HTMLElement }>('list')
const listEl = computed(() => list.value?.$el ?? null)
const { activeId, onKeyDown, moveTo } = useChoiceListbox({ open: ctx.open, rows: ctx.rows, selected: ctx.value, list: listEl })
// The highlight glides after the pointer and jumps after a key.
const glide = shallowRef(true)
provide(morphActiveKey, { activeId, glide, setActive: moveTo })
// Shared-layout morph: trigger box grows into the panel and back, one surface.
const morph = computed(() => ctx.reduce.value || ctx.instant.value ? INSTANT : morphSpring)

function onListKey(event: KeyboardEvent) {
  // Set before the key moves the active option, so its highlight jumps.
  glide.value = false
  if (event.key === 'Tab') {
    event.preventDefault()
    ctx.close(true)
  } else onKeyDown(event)
}
function onListPointerMove(event: PointerEvent) {
  if (event.pointerType !== 'touch') glide.value = true
}
</script>

<template>
  <!-- always-mounted, hidden — keeps item label registrations alive while closed so the trigger shows the selected value before first open -->
  <MorphRegistrar><div hidden><slot /></div></MorphRegistrar>

  <AnimatePresence :initial="false" mode="popLayout">
    <!-- The same soft shadow as the menus, so floating lists read as one family. -->
    <motion.div
      v-if="ctx.open.value" key="panel" :layout-id="ctx.layoutId" :transition="morph" :style="{ borderRadius: PANEL_RADIUS }"
      class="be-smorph-panel"
    >
      <!-- The panel sits over the returning trigger for the whole morph back, so its contents stop
           taking clicks and focus as soon as it starts leaving. The surface itself never takes
           pointer events, so the gate goes on this wrapper. -->
      <PresenceGate v-slot="{ gate }">
        <div class="be-smorph-gate" :inert="gate.inert" :style="gate.style">
          <!-- header mirrors the trigger (continuous morph) and collapses the panel back into the trigger when clicked -->
          <motion.button
            :id="ctx.headerId" type="button" layout="position" class="be-smorph-row be-smorph-header" aria-haspopup="listbox" aria-expanded="true"
            :aria-controls="ctx.listId" @click="(event: MouseEvent) => ctx.close(event.detail === 0)"
          >
            <span class="be-smorph-text" :data-placeholder="label ? undefined : ''">{{ label ?? ctx.placeholder.value }}</span>
            <motion.span aria-hidden="true" class="be-smorph-chevron" :animate="{ rotate: 180 }" :transition="morph">
              <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6" /></svg>
            </motion.span>
          </motion.button>

          <div class="be-smorph-rule" />

          <!-- The panel mounts fresh each open, so a keyboard open can simply leave the stagger out. -->
          <motion.ul
            :id="ctx.listId" ref="list" role="listbox" class="be-smorph-list" :aria-label="ctx.label.value"
            :aria-labelledby="ctx.label.value ? undefined : ctx.headerId" initial="hidden" animate="show"
            :variants="ctx.reduce.value || ctx.instant.value ? undefined : LIST" @keydown="onListKey" @pointermove="onListPointerMove"
          >
            <slot />
          </motion.ul>
        </div>
      </PresenceGate>
    </motion.div>
  </AnimatePresence>
</template>

<style scoped>
.be-smorph-panel { pointer-events: none; position: absolute; inset-inline: 0; top: 0; z-index: 30; box-sizing: border-box; overflow: hidden; border: 1px solid var(--beui-border); background: var(--beui-background); box-shadow: 0 8px 24px -8px rgb(0 0 0 / .16); }
.be-smorph-row { box-sizing: border-box; display: flex; width: 100%; height: 2.5rem; align-items: center; justify-content: space-between; gap: .5rem; margin: 0; padding: 0 1rem; font: inherit; font-size: .875rem; line-height: 1.25rem; }
.be-smorph-header { border: 0; background: transparent; color: var(--beui-foreground); outline: none; cursor: pointer; }
.be-smorph-text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--beui-foreground); }
.be-smorph-text[data-placeholder] { color: var(--beui-muted-foreground); }
.be-smorph-chevron { color: var(--beui-muted-foreground); }
.be-smorph-chevron svg { display: block; }
.be-smorph-rule { height: 1px; background: var(--beui-border); }
.be-smorph-list { box-sizing: border-box; margin: 0; padding: .5rem; list-style: none; }
</style>
