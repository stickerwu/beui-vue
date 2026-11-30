<script setup lang="ts">
import {
  DateRangePicker, DateRangePickerCalendar, DateRangePickerClear, DateRangePickerContent, DateRangePickerDropdown, DateRangePickerFooter,
  DateRangePickerGrid, DateRangePickerHeader, DateRangePickerSelection, DateRangePickerTrigger, type DateRange,
} from 'beui-vue'
import { ref } from 'vue'

const date = (daysAgo: number) => {
  const day = new Date()
  day.setDate(day.getDate() - daysAgo)
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
}
const today = date(0)
const range = ref<DateRange | null>({ from: date(6), to: today })
const day = ref<DateRange | null>({ from: today })
</script>
<template>
  <div class="pickers">
    <DateRangePickerDropdown v-model="day" mode="single" :max="today" close-on-select />
    <DateRangePicker v-model="range" label="Reporting period" :default-month="today" :max="today">
      <DateRangePickerTrigger />
      <DateRangePickerContent>
        <DateRangePickerCalendar bare>
          <DateRangePickerHeader />
          <DateRangePickerGrid />
          <DateRangePickerFooter>
            <div class="footer">
              <DateRangePickerSelection />
              <DateRangePickerClear />
            </div>
          </DateRangePickerFooter>
        </DateRangePickerCalendar>
      </DateRangePickerContent>
    </DateRangePicker>
  </div>
</template>
<style scoped>
.pickers { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 0.75rem; }
.footer { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; }
</style>
