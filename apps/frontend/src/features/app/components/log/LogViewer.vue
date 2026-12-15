<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useTranslation } from 'i18next-vue'
import { BBadge, BTd, BTh } from 'bootstrap-vue-next'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import DataTable from '@/features/app/components/table/LegacyDataTable.vue'
import EmptyState from '@/features/app/components/table/EmptyState.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useDataTable, type DataColumn } from '@/features/app/components/table/useDataTable'
import LoadErrorAlert from '@/features/app/components/LoadErrorAlert.vue'
import { formatDateTime } from '@/lib/format'
import { useMessage } from '@/lib/useMessage'
import { useLogStore, type LogEntry } from '../../stores/logStore'

/**
 * The log file of a service, newest first: searched, filtered by severity,
 * sorted and paged. `service` is the log's scope, as upstream's Log File pages
 * name it (`/ui/diagnostics/log/core/<service>`), e.g. "kea". `processes`
 * keeps the entries of those processes only, for a log several daemons share
 * (Kea's) or the system log.
 */
const props = withDefaults(
  defineProps<{ service: string; module?: string; processes?: readonly string[] }>(),
  { module: 'core', processes: () => [] }
)

const { t } = useTranslation()
const { render } = useMessage()
// The log is fixed for the life of the component.
const log = useLogStore().log(props.service, props.module)
const { list } = log
onMounted(() => void list.load())

const search = ref('')
const severity = ref('')

/** Syslog's order, most severe first: the filter offers those the log holds. */
const order = [
  'Emergency',
  'Alert',
  'Critical',
  'Error',
  'Warning',
  'Notice',
  'Informational',
  'Debug',
]
/** The log's entries, of `processes` only when given. */
const entries = computed(() =>
  props.processes.length === 0
    ? list.rows
    : list.rows.filter((row) => props.processes.includes(row.process))
)
/** As `list.empty`, of those entries. */
const empty = computed(() => (list.empty === null ? null : entries.value.length === 0))

const severities = computed(() => {
  const present = new Set(entries.value.map((row) => row.severity))
  return [
    ...order.filter((name) => present.has(name)),
    ...[...present].filter((name) => name && !order.includes(name)).sort(),
  ]
})
const severityOptions = computed(() => [
  { value: '', label: t('app.log.all_severities') },
  ...severities.value.map((value) => ({ value, label: value })),
])

const variant = (name: string) => {
  const rank = order.indexOf(name)
  return rank === -1 || rank > 4 ? 'secondary' : rank === 4 ? 'warning' : 'danger'
}

const needle = computed(() => search.value.trim().toLowerCase())
const rows = computed(() =>
  entries.value.filter(
    (row) =>
      (!severity.value || row.severity === severity.value) &&
      [row.message, row.process].some((text) => text.toLowerCase().includes(needle.value))
  )
)

const columns = computed((): DataColumn<LogEntry>[] => [
  { id: 'time', label: t('app.log.columns.time'), value: (row) => row.time || 0, fixed: true },
  {
    id: 'severity',
    label: t('app.log.columns.severity'),
    value: (row) => order.indexOf(row.severity),
  },
  { id: 'process', label: t('app.log.columns.process'), value: (row) => row.process },
  {
    id: 'pid',
    label: t('app.log.columns.pid'),
    value: (row) => Number(row.pid) || 0,
    hidden: true,
  },
  { id: 'message', label: t('app.log.columns.message'), value: (row) => row.message, fixed: true },
])
const table = useDataTable({ rows, columns, rowKey: (row) => row.id })

const filtered = computed(() => search.value !== '' || severity.value !== '')
const idPrefix = `log-${props.module}-${props.service}`
</script>

<template>
  <div>
    <div role="alert">
      <LoadErrorAlert
        v-if="list.error"
        :message="render(list.error)"
        @retry="list.load()"
      />
    </div>
    <TableContainer :empty="empty">
      <template #empty>{{ $t('app.log.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          :table="table"
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        >
          <SearchField v-model="search" />
          <label
            :for="`${idPrefix}-severity`"
            class="visually-hidden"
            >{{ $t('app.log.severity_filter') }}</label
          >
          <OptionSelect
            :id="`${idPrefix}-severity`"
            v-model="severity"
            :options="severityOptions"
            small
          />
        </TableToolbar>
      </template>
      <DataTable
        :table="table"
        :caption="$t('app.log.caption')"
        :loading="list.loading"
      >
        <template #cell="{ id, row }">
          <BTh
            v-if="id === 'time'"
            scope="row"
            class="fw-normal text-nowrap"
            >{{ Number.isNaN(row.time) ? '–' : formatDateTime(row.time) }}</BTh
          >
          <BTd v-else-if="id === 'severity'">
            <BBadge :variant="variant(row.severity)">{{ row.severity }}</BBadge>
          </BTd>
          <BTd v-else-if="id === 'process'">{{ row.process }}</BTd>
          <BTd v-else-if="id === 'pid'">{{ row.pid }}</BTd>
          <BTd
            v-else
            class="text-break font-monospace small"
            >{{ row.message }}</BTd
          >
        </template>
        <template #empty>
          <EmptyState
            v-if="filtered"
            :text="$t('app.log.no_matches')"
          />
        </template>
      </DataTable>
      <p
        v-if="log.total > list.rows.length"
        class="small text-body-secondary mt-3 mb-0"
      >
        {{ $t('app.log.truncated', { shown: list.rows.length, total: log.total }) }}
      </p>
    </TableContainer>
  </div>
</template>
