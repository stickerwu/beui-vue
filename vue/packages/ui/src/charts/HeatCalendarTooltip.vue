<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import NumberTicker from '../numeric/NumberTicker.vue'
import ChartTip from './ChartTip.vue'
import { useHeatCalendar, type HeatCalendarCell, type HeatCalendarTooltipData } from './heat-calendar-context'

defineSlots<{
  /** Custom tooltip content for the hovered cell, or the span being previewed. */
  default?(props: { data: HeatCalendarTooltipData }): unknown
}>()
const { gridEl, tooltipId, tip, tooltip, unit, t, formats } = useHeatCalendar()

// dismissed (Escape, or a tap elsewhere) until the tip moves to another cell
const dismissed = shallowRef<HeatCalendarCell | null>(null)
const tipKey = computed(() => tip.value ? `${tip.value.w}-${tip.value.d}` : 'closed')
const open = computed(() => tooltip.value !== null && dismissed.value !== tip.value)
const anchor = computed(() => {
  const at = tip.value
  return at ? gridEl.value?.querySelector<HTMLElement>(`[data-heat-cell="${at.w}-${at.d}"]`) ?? null : null
})
// ChartTip listens for Escape and outside presses through the shared overlay stack and says so here.
const dismiss = () => { dismissed.value = tip.value }
</script>

<template>
  <ChartTip :key="tipKey" :id="tooltipId" :open="open" :anchor="anchor" :follow-cursor="false" side="top" @dismiss="dismiss">
    <slot v-if="tooltip" :data="tooltip">
      <span class="heat-tip">
        <span class="count"><NumberTicker :value="tooltip.days > 1 ? tooltip.total : tooltip.count" :duration="0.35" :start-on-view="false" />{{ unit }}</span>
        <span class="muted">{{ tooltip.days > 1 ? t('range', { start: formats.range.format(tooltip.startDate), end: formats.range.format(tooltip.endDate) }) : formats.day.format(tooltip.date) }}</span>
        <span v-if="tooltip.days > 1" class="muted">{{ t('days', { days: tooltip.days }) }}</span>
      </span>
    </slot>
  </ChartTip>
</template>

<!-- Tooltip content is teleported to the body, so its rules cannot be scoped. -->
<style>
.chart-tip .heat-tip { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; text-align: left; line-height: calc(4 / 3); }
.chart-tip .heat-tip .count { display: inline-flex; align-items: center; gap: 4px; font-family: var(--font-mono, ui-monospace, monospace); font-variant-numeric: tabular-nums; }
.chart-tip .heat-tip .muted { color: var(--beui-muted-foreground); }
</style>
