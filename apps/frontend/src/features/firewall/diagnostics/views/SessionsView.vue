<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import TabPage from '@/features/app/components/TabPage.vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import DataTable from '@/features/app/components/table/DataTable.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useColumns, type DataColumn } from '@/features/app/components/table/useColumns'
import { formatBytes, formatNumber } from '@/lib/format'
import DirectionIcon from '../../components/DirectionIcon.vue'
import { ruleEditPath } from '../../paths'
import EndpointText from '../components/EndpointText.vue'
import RuleFilter from '../components/RuleFilter.vue'
import { usePagedFilters } from '../pagedFilters'
import { useSessionsStore, type Session } from '../stores/sessions'

/**
 * Upstream's Diagnostics › Sessions: pf's states as pftop shows them, with
 * their age, expiry and traffic; paged, sorted and searched by the firewall,
 * and filtered by the rule that made them (in the URL). Read only.
 */
const store = useSessionsStore()
const { t } = useTranslation()
const { rule, page, empty } = usePagedFilters(store, store.sessions)

const number = (value: number) => formatNumber(value)
const columns = computed((): DataColumn<Session>[] => [
  // The firewall's fields: the keys a sort sends.
  { key: 'dir', title: t('firewall.diagnostics.sessions.columns.dir') },
  { key: 'proto', title: t('firewall.diagnostics.sessions.columns.proto') },
  {
    key: 'source',
    title: t('firewall.diagnostics.sessions.columns.source'),
    rowHeader: true,
    sortable: false,
    cellProps: { class: 'font-weight-regular' },
  },
  // Hidden, as Avg: empty but for a rule that routes (route-to), and the
  // table is wide.
  {
    key: 'gateway',
    title: t('firewall.diagnostics.sessions.columns.gateway'),
    sortable: false,
    hidden: true,
  },
  {
    key: 'destination',
    title: t('firewall.diagnostics.sessions.columns.destination'),
    sortable: false,
  },
  { key: 'state', title: t('firewall.diagnostics.sessions.columns.state') },
  {
    key: 'age',
    title: t('firewall.diagnostics.sessions.columns.age'),
    value: (row) => number(row.age),
  },
  {
    key: 'expire',
    title: t('firewall.diagnostics.sessions.columns.expire'),
    value: (row) => number(row.expire),
  },
  {
    key: 'pkts',
    title: t('firewall.diagnostics.sessions.columns.pkts'),
    value: (row) => number(row.pkts),
  },
  {
    key: 'bytes',
    title: t('firewall.diagnostics.sessions.columns.bytes'),
    value: (row) => formatBytes(row.bytes),
    cellProps: { class: 'text-no-wrap' },
  },
  {
    key: 'avg',
    title: t('firewall.diagnostics.sessions.columns.avg'),
    value: (row) => number(row.avg),
    hidden: true,
  },
  {
    key: 'descr',
    title: t('firewall.diagnostics.sessions.columns.rule'),
    value: (row) => row.rule.descr,
  },
])
const table = useColumns(columns)
const endpoints = ['source', 'gateway', 'destination'] as const

/** A rule made here opens in Rules; the firewall's own have no page. */
const ruleLink = (row: Session) => ruleEditPath(row.rule.label)
</script>

<template>
  <TabPage
    :error="store.sessions.error"
    :retry="() => store.sessions.reload()"
  >
    <TableContainer :empty="empty">
      <template #empty>{{ $t('firewall.diagnostics.sessions.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          :table="table"
          refreshable
          :loading="store.sessions.loading"
          @refresh="store.sessions.reload()"
        >
          <SearchField
            v-model="store.search"
            :label="$t('firewall.diagnostics.sessions.search')"
          />
          <RuleFilter v-model="rule" />
        </TableToolbar>
      </template>
      <DataTable
        v-model:page="page"
        :headers="table.headers"
        :items="store.sessions.rows"
        item-value="key"
        :items-length="store.sessions.total"
        :caption="$t('firewall.diagnostics.sessions.caption')"
        :loading="store.sessions.loading"
        @update:options="store.sessions.load"
      >
        <template #item.dir="{ item }">
          <DirectionIcon :dir="item.dir" />
        </template>
        <template
          v-for="key in endpoints"
          :key="key"
          #[`item.${key}`]="{ item }"
        >
          <EndpointText :endpoint="item[key]" />
        </template>
        <template #item.descr="{ item }">
          <RouterLink
            v-if="ruleLink(item)"
            :to="ruleLink(item) ?? ''"
            >{{ item.rule.descr }}</RouterLink
          >
          <template v-else>{{ item.rule.descr }}</template>
        </template>
      </DataTable>
    </TableContainer>
  </TabPage>
</template>
