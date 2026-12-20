<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import DetailDrawer from '@/features/app/components/DetailDrawer.vue'
import DrawerFooter from '@/features/app/components/DrawerFooter.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import StaticAction from '@/features/app/components/StaticAction.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { firewallPaths } from '../../paths'

// A new schedule, laid out as the legacy firewall_schedule_edit.php: empty and
// disabled, as the core API lacks it. Upstream picks the days on a month's
// calendar (or all of a weekday by its header); here they are the weekdays.

const { t } = useTranslation()

const months = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
] as const
const days = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const

const monthOptions = computed(() =>
  months.map((month) => ({ value: month, label: t(`firewall.schedules.months.${month}`) }))
)
const dayOptions = computed(() =>
  days.map((day) => ({ value: day, label: t(`firewall.schedules.days.${day}`) }))
)
</script>

<template>
  <DetailDrawer
    :title="t('firewall.schedules.new')"
    :close-to="firewallPaths.settingsSchedules"
  >
    <TabPage no-api>
      <SettingsCard :title="t('firewall.schedules.sections.information')">
        <TextField
          id="schedule-name"
          model-value=""
          :label="t('firewall.schedules.fields.name.label')"
        />
        <TextField
          id="schedule-description"
          model-value=""
          :label="t('firewall.schedules.fields.description.label')"
          :help="t('firewall.schedules.fields.description.help')"
        />
        <SelectField
          id="schedule-month"
          model-value=""
          :label="t('firewall.schedules.fields.month.label')"
          :options="monthOptions"
        />
        <MultiSelectField
          id="schedule-days"
          :model-value="[]"
          :label="t('firewall.schedules.fields.days.label')"
          :options="dayOptions"
        />
        <TextField
          id="schedule-start"
          model-value=""
          :label="t('firewall.schedules.fields.start.label')"
          :help="t('firewall.schedules.fields.start.help')"
        />
        <TextField
          id="schedule-stop"
          model-value=""
          :label="t('firewall.schedules.fields.stop.label')"
        />
        <TextField
          id="schedule-range-description"
          model-value=""
          :label="t('firewall.schedules.fields.range_description.label')"
          :help="t('firewall.schedules.fields.range_description.help')"
        />
        <template #actions>
          <StaticAction>{{ t('firewall.schedules.add_time') }}</StaticAction>
          <StaticAction>{{ t('firewall.schedules.clear_selection') }}</StaticAction>
        </template>
      </SettingsCard>

      <SettingsCard :title="t('firewall.schedules.sections.repeat')">
        <template #info>
          <ListTable
            :caption="t('firewall.schedules.ranges.caption')"
            :rows="[]"
            :row-key="() => ''"
            :empty-text="t('firewall.schedules.ranges.empty')"
          >
            <template #header>
              <th scope="col">{{ t('firewall.schedules.ranges.columns.days') }}</th>
              <th scope="col">{{ t('firewall.schedules.ranges.columns.start') }}</th>
              <th scope="col">{{ t('firewall.schedules.ranges.columns.stop') }}</th>
              <th scope="col">{{ t('firewall.schedules.ranges.columns.description') }}</th>
            </template>
            <template #row />
          </ListTable>
        </template>
      </SettingsCard>
    </TabPage>
    <template #footer="{ close }"><DrawerFooter @close="close" /></template>
  </DetailDrawer>
</template>
