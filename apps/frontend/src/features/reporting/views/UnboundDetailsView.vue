<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import DataTable from '@/features/app/components/table/LegacyDataTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import type { RowColor } from '@/features/app/components/table/status'
import { useDataTable, type DataColumn } from '@/features/app/components/table/useDataTable'
import { formatDateTime, formatNumber } from '@/lib/format'
import ReportingPage from '../components/ReportingPage.vue'
import UnboundGate from '../components/UnboundGate.vue'
import { detailPath, reportingPaths } from '../paths'
import { useUnboundOverviewStore } from '../stores/unboundOverview'
import { useUnboundQueriesStore, type DnsQuery } from '../stores/unboundQueries'

const overview = useUnboundOverviewStore()
const store = useUnboundQueriesStore()
const { t } = useTranslation()

const isOn = computed(() => overview.enabled.data === true)
/** Unknown yet whether there is anything: the table shows placeholders. */
const isPending = computed(() => overview.enabled.data == null && !overview.enabled.error)
const load = async () => {
  if (isOn.value) await store.list.load()
}
watch(isOn, load, { immediate: true })
const retry = async () => {
  await overview.enabled.load()
  await load()
}

const search = ref('')
/** '' for all. */
const action = ref('')
// Upstream's names of them, which it does not translate.
const actions = computed(() => [
  { value: '', label: t('reporting.unbound.details.all_actions') },
  ...['Pass', 'Block', 'Drop'].map((value) => ({ value, label: value })),
])
const rows = computed(() => {
  const needle = search.value.trim().toLowerCase()
  return store.list.rows.filter(
    (row) =>
      (!action.value || row.action === action.value) &&
      [
        row.client,
        row.type,
        row.domain,
        row.action,
        row.source,
        row.returnCode,
        row.blocklist,
        row.policy,
      ].some((text) => text.toLowerCase().includes(needle))
  )
})

const columns = computed((): DataColumn<DnsQuery>[] => [
  {
    id: 'time',
    label: t('reporting.unbound.details.columns.time'),
    value: (row) => row.time,
    fixed: true,
  },
  {
    id: 'client',
    label: t('reporting.unbound.details.columns.client'),
    value: (row) => row.client,
  },
  { id: 'type', label: t('reporting.unbound.details.columns.type'), value: (row) => row.type },
  {
    id: 'domain',
    label: t('reporting.unbound.details.columns.domain'),
    value: (row) => row.domain,
  },
  {
    id: 'action',
    label: t('reporting.unbound.details.columns.action'),
    value: (row) => row.action,
  },
  {
    id: 'resolveTime',
    label: t('reporting.unbound.details.columns.resolve_time'),
    value: (row) => row.resolveTime ?? -1,
  },
  {
    id: 'source',
    label: t('reporting.unbound.details.columns.source'),
    value: (row) => row.source,
    hidden: true,
  },
  {
    id: 'returnCode',
    label: t('reporting.unbound.details.columns.return_code'),
    value: (row) => row.returnCode,
    hidden: true,
  },
  {
    id: 'ttl',
    label: t('reporting.unbound.details.columns.ttl'),
    value: (row) => row.ttl ?? -1,
    hidden: true,
  },
  {
    id: 'dnssec',
    label: t('reporting.unbound.details.columns.dnssec'),
    value: (row) => row.dnssec,
    hidden: true,
  },
  {
    id: 'blocklist',
    label: t('reporting.unbound.details.columns.blocklist'),
    value: (row) => row.blocklist,
    hidden: true,
  },
  {
    id: 'policy',
    label: t('reporting.unbound.details.columns.policy'),
    value: (row) => row.policy,
    hidden: true,
  },
  {
    id: 'family',
    label: t('reporting.unbound.details.columns.family'),
    value: (row) => row.family,
    hidden: true,
  },
])
const table = useDataTable<DnsQuery>({ rows, columns, rowKey: ({ id }) => id })

const cells: Record<string, (row: DnsQuery) => string> = {
  client: (row) => row.client,
  type: (row) => row.type,
  domain: (row) => row.domain,
  action: (row) => row.action,
  resolveTime: ({ resolveTime }) =>
    resolveTime === null ? '' : t('reporting.unbound.details.milliseconds', { value: resolveTime }),
  source: (row) => row.source,
  returnCode: (row) => row.returnCode,
  ttl: ({ ttl }) => (ttl === null ? '' : formatNumber(ttl)),
  dnssec: (row) => row.dnssec,
  blocklist: (row) => row.blocklist,
  policy: (row) => row.policy,
  family: (row) => row.family,
}

const colors: RowColor[] = ['success', 'info', 'warning', 'danger', 'error']
const rowClass = ({ status }: DnsQuery) => (colors[status] ? `row-${colors[status]}` : '')
</script>

<template>
  <ReportingPage
    page="unbound"
    :error="overview.enabled.error ?? store.list.error"
    :retry="retry"
  >
    <UnboundGate>
      <TableToolbar
        :table="table"
        refreshable
        :loading="store.list.loading"
        @refresh="load"
      >
        <SearchField v-model="search" />
        <label
          for="unbound-action"
          class="visually-hidden"
          >{{ $t('reporting.unbound.details.action_filter') }}</label
        >
        <OptionSelect
          id="unbound-action"
          v-model="action"
          :options="actions"
          small
        />
      </TableToolbar>
      <DataTable
        :table="table"
        :caption="$t('reporting.unbound.details.caption')"
        :to="(row) => detailPath(reportingPaths.unboundDetails, row.id)"
        :row-class="rowClass"
        :loading="store.list.loading || isPending"
        :empty-text="
          search || action
            ? $t('reporting.common.no_matches')
            : $t('reporting.unbound.details.empty')
        "
      >
        <template #cell="{ id, row, to }">
          <BTh
            v-if="id === 'time'"
            scope="row"
            class="fw-normal text-nowrap"
          >
            <RowLink :to="to">{{ formatDateTime(row.time) }}</RowLink>
          </BTh>
          <BTd v-else>{{ cells[id]?.(row) || '–' }}</BTd>
        </template>
      </DataTable>
    </UnboundGate>
  </ReportingPage>
</template>
