<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import DataTable from '@/features/app/components/table/DataTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import type { RowColor } from '@/features/app/components/table/status'
import { useColumns, type DataColumn } from '@/features/app/components/table/useColumns'
import { formatDateTime, formatNumber } from '@/lib/format'
import TabPage from '@/features/app/components/TabPage.vue'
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
    key: 'time',
    title: t('reporting.unbound.details.columns.time'),
    rowHeader: true,
    cellProps: { class: 'font-weight-regular text-no-wrap' },
  },
  {
    key: 'client',
    title: t('reporting.unbound.details.columns.client'),
  },
  { key: 'type', title: t('reporting.unbound.details.columns.type') },
  {
    key: 'domain',
    title: t('reporting.unbound.details.columns.domain'),
  },
  {
    key: 'action',
    title: t('reporting.unbound.details.columns.action'),
  },
  {
    key: 'resolveTime',
    title: t('reporting.unbound.details.columns.resolve_time'),
    value: (row) => row.resolveTime ?? -1,
  },
  {
    key: 'source',
    title: t('reporting.unbound.details.columns.source'),
    hidden: true,
  },
  {
    key: 'returnCode',
    title: t('reporting.unbound.details.columns.return_code'),
    hidden: true,
  },
  {
    key: 'ttl',
    title: t('reporting.unbound.details.columns.ttl'),
    value: (row) => row.ttl ?? -1,
    hidden: true,
  },
  {
    key: 'dnssec',
    title: t('reporting.unbound.details.columns.dnssec'),
    hidden: true,
  },
  {
    key: 'blocklist',
    title: t('reporting.unbound.details.columns.blocklist'),
    hidden: true,
  },
  {
    key: 'policy',
    title: t('reporting.unbound.details.columns.policy'),
    hidden: true,
  },
  {
    key: 'family',
    title: t('reporting.unbound.details.columns.family'),
    hidden: true,
  },
])
const table = useColumns(columns)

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
  <TabPage
    :error="overview.enabled.error ?? store.list.error"
    :retry="retry"
  >
    <UnboundGate>
      <TableContainer :empty="store.list.empty">
        <template #empty>{{ $t('reporting.unbound.details.empty') }}</template>
        <template #toolbar>
          <TableToolbar
            :table="table"
            refreshable
            :loading="store.list.loading"
            @refresh="load"
          >
            <SearchField v-model="search" />
            <label
              for="unbound-action"
              class="d-sr-only"
              >{{ $t('reporting.unbound.details.action_filter') }}</label
            >
            <OptionSelect
              id="unbound-action"
              v-model="action"
              :options="actions"
              small
            />
          </TableToolbar>
        </template>
        <DataTable
          :headers="table.headers"
          :items="rows"
          item-value="id"
          :row-class="rowClass"
          :caption="$t('reporting.unbound.details.caption')"
          :to="(row) => detailPath(reportingPaths.unboundDetails, row.id)"
          :loading="store.list.loading || isPending"
        >
          <template #item.time="{ item: row, to }">
            <RowLink :to="to">{{ formatDateTime(row.time) }}</RowLink>
          </template>
          <!-- The cells of plain text, as `cells` formats them. -->
          <template
            v-for="(format, key) in cells"
            :key="key"
            #[`item.${key}`]="{ item: row }"
          >
            {{ format(row) || '–' }}
          </template>
        </DataTable>
      </TableContainer>
    </UnboundGate>
  </TabPage>
</template>
