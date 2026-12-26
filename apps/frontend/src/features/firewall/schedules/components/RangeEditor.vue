<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import FormDrawer from '@/features/app/components/FormDrawer.vue'
import DetailItem from '@/features/app/components/facts/DetailItem.vue'
import DetailList from '@/features/app/components/facts/DetailList.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import SampleNotice from '@/features/app/components/SampleNotice.vue'
import { useRecordForm } from '@/features/app/composables/useRecordForm'
import { firewallPaths } from '../../paths'
import { startOptions, stopOptions } from '../calendar'
import { rangeModel } from '../models'
import { useSchedulesStore } from '../stores/schedules'
import YearlyDatesField from './YearlyDatesField.vue'

/**
 * Drawer of a time range of a schedule (dialogScheduleRange.xml); adds one
 * without `id`. It repeats on weekdays or on dates: upstream hides one while the
 * other has a value, here the user chooses.
 */
const props = defineProps<{ schedule: string; id?: string }>()

const { t } = useTranslation()
const { list, rangeEditor, rangeRemoval } = useSchedulesStore()

type Repeats = 'weekly' | 'yearly'
const repeats = ref<Repeats>('weekly')

const form = useRecordForm({
  schema: rangeModel,
  editor: rangeEditor,
  id: () => props.id,
  closeTo: firewallPaths.schedules,
  idPrefix: 'firewall-schedule-range',
  textBase: 'firewall.schedule_ranges',
  removal: rangeRemoval,
  applies: {
    position: () => repeats.value === 'weekly',
    dates: () => repeats.value === 'yearly',
  },
})
watch(
  () => form.saved,
  (saved) => (repeats.value = saved && saved.dates.length > 0 ? 'yearly' : 'weekly'),
  { immediate: true }
)

/** The firewall takes days or dates, never both. */
function setRepeats(value: Repeats) {
  repeats.value = value
  form.set(value === 'weekly' ? 'dates' : 'position', [])
}

const scheduleName = computed(() => list.rows.find(({ id }) => id === props.schedule)?.name ?? '')

const start = computed(() => {
  const binding = form.select('start_time')
  return { ...binding, options: startOptions(binding.options) }
})
const stop = computed(() => {
  const binding = form.select('stop_time')
  return { ...binding, options: stopOptions(binding.options, form.draft?.start_time ?? '') }
})
/** A stop time that the new start time rules out has to be chosen again. */
function setStart(value: string) {
  form.set('start_time', value)
  if ((form.draft?.stop_time ?? '') <= value) form.set('stop_time', '')
}
</script>

<template>
  <FormDrawer
    v-bind="form.drawer"
    :save="{ blocked: true }"
    :save-hint="t('app.sample.save_hint')"
  >
    <SampleNotice />
    <DetailList class="mb-3">
      <DetailItem :label="t('firewall.schedule_ranges.schedule')">{{ scheduleName }}</DetailItem>
    </DetailList>

    <SectionCard>
      <span
        :id="form.id('repeats')"
        class="field-label"
        >{{ t('firewall.schedule_ranges.repeats.label') }}</span
      >
      <v-radio-group
        :model-value="repeats"
        :aria-labelledby="form.id('repeats')"
        inline
        hide-details
        class="mb-4"
        @update:model-value="(value) => setRepeats(value as Repeats)"
      >
        <v-radio
          value="weekly"
          :label="t('firewall.schedule_ranges.repeats.weekly')"
        />
        <v-radio
          value="yearly"
          :label="t('firewall.schedule_ranges.repeats.yearly')"
        />
      </v-radio-group>
      <MultiSelectField
        v-if="repeats === 'weekly'"
        v-bind="form.multi('position')"
      />
      <YearlyDatesField
        v-else
        v-bind="form.tags('dates')"
      />
      <SelectField
        v-bind="start"
        @update:model-value="setStart"
      />
      <SelectField v-bind="stop" />
      <p class="text-body-small text-medium-emphasis mt-0 mb-3">
        {{ t('firewall.schedule_ranges.past_midnight') }}
      </p>
      <TextField v-bind="form.text('rangedescr')" />
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
      disabled
    >
      {{ t('app.sample.remove_hint') }}
    </RecordRemoval>
  </FormDrawer>
</template>
