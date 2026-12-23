<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useTranslation } from 'i18next-vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import DataTable from '@/features/app/components/table/DataTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import type { DataColumn } from '@/features/app/components/table/useColumns'
import TabPage from '@/features/app/components/TabPage.vue'
import { createPath, editPath, firewallPaths, scheduleRangesPath } from '../../paths'
import ScheduleStatusChip from '../components/ScheduleStatusChip.vue'
import { useSchedulesStore, type ScheduleStatus } from '../stores/schedules'

/**
 * Firewall schedules, each heading its time ranges (upstream's schedule.volt,
 * from OPNsense 27.1, has a table each).
 */
const { t } = useTranslation()
const route = useRoute()
const { list } = useSchedulesStore()
onMounted(() => void list.load())

/** A line of the table: a schedule, heading its group, or one of its time ranges. */
interface Line {
  id: string
  /** The schedule's place in the list: the groups keep the list's order. */
  group: number
  kind: 'schedule' | 'range'
  /** The schedule the line belongs to. */
  schedule: string
  /** A schedule's name, or a range's days. */
  name: string
  time: string
  /** Only a schedule's: the firewall tells it for the whole. */
  status: ScheduleStatus | null
  description: string
}

const groups = computed(() =>
  list.rows.map((schedule, group): Line[] => [
    {
      id: schedule.id,
      group,
      kind: 'schedule',
      schedule: schedule.id,
      name: schedule.name,
      time: '',
      status: schedule.status,
      description: schedule.description,
    },
    ...schedule.ranges.map(
      (range): Line => ({
        id: range.id,
        group,
        kind: 'range',
        schedule: schedule.id,
        name: range.days,
        time: range.time,
        status: null,
        description: range.description,
      })
    ),
  ])
)

const search = ref('')
/** A schedule stays whole: without its ranges it would look as if it had none. */
const lines = computed(() => {
  const needle = search.value.trim().toLowerCase()
  return groups.value
    .filter((group) =>
      group.some(({ name, time, description }) =>
        [name, time, description].some((value) => value.toLowerCase().includes(needle))
      )
    )
    .flat()
})

const headers = computed((): DataColumn<Line>[] => [
  { key: 'name', title: t('firewall.schedules.columns.name'), rowHeader: true, sortable: false },
  { key: 'time', title: t('firewall.schedules.columns.time'), sortable: false },
  { key: 'status', title: t('firewall.schedules.columns.status'), sortable: false },
  { key: 'description', title: t('firewall.schedules.columns.description'), sortable: false },
])

const lineTo = ({ kind, id, schedule }: Line) =>
  editPath(kind === 'schedule' ? firewallPaths.schedules : scheduleRangesPath(schedule), id)
</script>

<template>
  <TabPage
    sample
    :error="list.error"
    :retry="list.load"
  >
    <TableContainer :empty="list.empty">
      <template #empty>{{ t('firewall.schedules.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        >
          <SearchField v-model="search" />
        </TableToolbar>
      </template>
      <DataTable
        :headers="headers"
        :items="lines"
        item-value="id"
        :caption="t('firewall.schedules.title')"
        :to="lineTo"
        :is-current="(line) => line.id === route.params.id"
        :loading="list.loading"
        group-by="group"
        :group-head="(line) => line.kind === 'schedule'"
        :group-label="(head) => t('firewall.schedules.ranges_of', { name: head?.name ?? '' })"
        :group-values="groups.map((_, group) => String(group))"
        virtual
      >
        <template #item.name="{ item: line, to }">
          <RowLink
            :to="to"
            :class="{ 'font-weight-bold': line.kind === 'schedule' }"
          >
            {{ line.name }}
          </RowLink>
        </template>
        <template #item.time="{ item: line }">
          <span class="text-no-wrap">{{ line.time }}</span>
        </template>
        <template #item.status="{ item: line }">
          <ScheduleStatusChip
            v-if="line.status"
            :status="line.status"
          />
        </template>
        <template #group-empty="{ head }">
          <span class="text-body-small text-medium-emphasis">
            {{ t('firewall.schedules.no_ranges') }}
            <RouterLink
              v-if="head"
              :to="createPath(scheduleRangesPath(head.id))"
              >{{ t('firewall.schedule_ranges.add') }}</RouterLink
            >
          </span>
        </template>
      </DataTable>
      <template #add>
        <AddButton :to="createPath(firewallPaths.schedules)">
          {{ t('firewall.schedules.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </TabPage>
</template>
