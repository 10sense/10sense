<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import type { VDatePicker } from 'vuetify/components/VDatePicker'
import { useTranslation } from 'i18next-vue'
import { mdiChevronLeft, mdiChevronRight } from '@mdi/js'
import HelpTip from '@/features/app/components/form/HelpTip.vue'
import RequiredMark from '@/features/app/components/form/RequiredMark.vue'
import { useFieldState } from '@/features/app/components/form/useFieldState'
import { datesText, fromDate, LEAP_YEAR, toDate } from '../calendar'

/**
 * Dates of every year (`MM/DD`), chosen in a calendar without a year and listed
 * under it, each with a button to remove it.
 */
// The binder's `options` and `placeholder` have no place here.
defineOptions({ inheritAttrs: false })
const props = defineProps<{
  id: string
  label: string
  help?: string
  error?: string
  /** Marks the label: at least one date must be chosen. */
  required?: boolean
}>()
const model = defineModel<string[]>({ required: true })
const { error, required, describedBy } = useFieldState(props)
const { t, i18next } = useTranslation()

const sorted = computed(() => [...model.value].sort())
const chosen = computed(() => sorted.value.map(toDate))
function choose(value: unknown) {
  model.value = (value as Date[]).map(fromDate).sort()
}

const month = ref(chosen.value[0]?.getMonth() ?? 0)
/** The calendar's own heading would name the year. */
const monthName = computed(() =>
  new Intl.DateTimeFormat(i18next.language, { month: 'long' }).format(
    new Date(LEAP_YEAR, month.value)
  )
)
/** With a listener, the calendar's year is ours: on Escape it would go to today's. */
const keepYear = () => {}
const picker = useTemplateRef<VDatePicker>('picker')
/** An arrow key past the end of a month: on to the next one, and from December to January. */
async function crossMonth({ targetIsoDate }: { targetIsoDate: string }) {
  const [, targetMonth, day] = targetIsoDate.split('-')
  month.value = Number(targetMonth) - 1
  await nextTick()
  picker.value?.focusDate(`${LEAP_YEAR}-${targetMonth}-${day}`)
}

/**
 * A date falls on another weekday each year: the calendar has no weekdays, and
 * its rows count from the 1st.
 */
const firstDay = computed(() => new Date(LEAP_YEAR, month.value).getDay())
</script>

<template>
  <div
    :id="id"
    class="field"
    role="group"
    tabindex="-1"
    :aria-labelledby="`${id}-label`"
    :aria-describedby="describedBy"
  >
    <div class="d-flex align-center ga-1 mb-1">
      <span
        :id="`${id}-label`"
        class="field-label"
        >{{ label
        }}<RequiredMark
          v-if="required"
          :filled="model.length > 0"
      /></span>
      <HelpTip
        v-if="help"
        :id="`${id}-help`"
        :label="label"
        :text="help"
      />
    </div>
    <v-date-picker
      ref="picker"
      v-model:month="month"
      :model-value="chosen"
      multiple
      hide-header
      hide-weekdays
      weeks-in-month="dynamic"
      :first-day-of-week="firstDay"
      color="primary"
      no-auto-navigation
      :year="LEAP_YEAR"
      :min="new Date(LEAP_YEAR, 0, 1)"
      :max="new Date(LEAP_YEAR, 11, 31)"
      @update:model-value="choose"
      @update:year="keepYear"
      @boundary-navigate="crossMonth"
    >
      <template #controls="{ disabled, openMonths, prevMonth, nextMonth }">
        <v-btn
          :icon="mdiChevronLeft"
          :disabled="disabled.includes('prev-month')"
          :aria-label="t('firewall.schedule_ranges.calendar.previous')"
          @click="prevMonth"
        />
        <v-btn
          :aria-label="t('firewall.schedule_ranges.calendar.choose', { month: monthName })"
          @click="openMonths"
        >
          {{ monthName }}
        </v-btn>
        <v-btn
          :icon="mdiChevronRight"
          :disabled="disabled.includes('next-month')"
          :aria-label="t('firewall.schedule_ranges.calendar.next')"
          @click="nextMonth"
        />
      </template>
      <!-- Vuetify's own button, but its label would name the weekday and the year. -->
      <template #day="{ props: day, item }">
        <v-btn
          v-bind="day"
          :aria-label="datesText([fromDate(item.date as Date)])"
          :aria-pressed="item.isSelected"
        >
          {{ item.localized }}
        </v-btn>
      </template>
    </v-date-picker>
    <div class="d-flex flex-wrap ga-1 mt-2">
      <v-chip
        v-for="date in sorted"
        :key="date"
        size="small"
        closable
        :close-label="t('firewall.schedule_ranges.calendar.remove', { date: datesText([date]) })"
        @click:close="model = model.filter((other) => other !== date)"
      >
        {{ datesText([date]) }}
      </v-chip>
    </div>
    <div
      :id="`${id}-error`"
      class="field-message text-error"
    >
      {{ error || '\u00a0' }}
    </div>
  </div>
</template>
