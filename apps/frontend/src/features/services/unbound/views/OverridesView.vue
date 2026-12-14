<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useTranslation } from 'i18next-vue'
import { BBadge, BTd, BTh } from 'bootstrap-vue-next'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faTurnUp } from '@fortawesome/free-solid-svg-icons'
import CsvImportExport from '@/features/app/components/CsvImportExport.vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import DataTable from '@/features/app/components/table/DataTable.vue'
import EmptyState from '@/features/app/components/table/EmptyState.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useDataTable, type DataColumn } from '@/features/app/components/table/useDataTable'
import Notice from '@/features/settings/components/common/Notice.vue'
import ServicePage from '../../components/ServicePage.vue'
import { createPath, editPath, servicesPaths } from '../../paths'
import { enabledStatus } from '../../status'
import UnboundGate from '../components/UnboundGate.vue'
import {
  fqdn,
  useUnboundOverridesStore,
  type HostAlias,
  type HostOverride,
} from '../stores/overrides'
import { useUnboundServiceStore } from '../stores/service'
import { useFirewallVersionStore } from '@/store/firewallVersion'

/**
 * Host overrides, each followed by its aliases (as upstream's tree since 26.7):
 * unbounded, so sorted, paged and searched by override.
 */
const store = useUnboundOverridesStore()
const { list } = store
const { apply, control: serviceControl } = useUnboundServiceStore()
const { t } = useTranslation()
const version = useFirewallVersionStore()
onMounted(() => {
  void list.load()
  void version.load()
})

/** CSV import and export came with 26.7.8. */
const hasCsv = computed(() => version.atLeast('26.7.8') === true)

type Row = ({ kind: 'override' } & HostOverride) | ({ kind: 'alias' } & HostAlias)

const search = ref('')
const needle = computed(() => search.value.trim().toLowerCase())
const matches = (...texts: string[]) =>
  texts.some((text) => text.toLowerCase().includes(needle.value))
const overrideMatches = (row: HostOverride) =>
  matches(fqdn(row), row.type, row.value, row.description)
const aliasMatches = (alias: HostAlias) => matches(alias.name, alias.description)

/** An override shows when it or one of its aliases matches. */
const rows = computed((): Row[] =>
  list.rows
    .filter((row) => overrideMatches(row) || row.aliases.some(aliasMatches))
    .map((row) => ({ kind: 'override', ...row }))
)
const byId = computed(() => new Map(list.rows.map((row) => [row.id, row])))

/** All its aliases when the override matches, else the ones that do. */
function aliasRows(row: Row): Row[] {
  if (row.kind !== 'override') return []
  const shown = overrideMatches(row) ? row.aliases : row.aliases.filter(aliasMatches)
  return shown.map((alias) => ({ kind: 'alias', ...alias }))
}

/** An alias answers only while its override is enabled too. */
const isActive = (row: Row) =>
  row.enabled && (row.kind === 'override' || byId.value.get(row.host)?.enabled === true)

const columns = computed((): DataColumn<Row>[] => [
  {
    id: 'host',
    label: t('services.unbound.overrides.columns.host'),
    value: (row) => row.hostname,
    fixed: true,
  },
  {
    id: 'domain',
    label: t('services.unbound.overrides.columns.domain'),
    value: (row) => row.domain,
  },
  {
    id: 'type',
    label: t('services.unbound.overrides.columns.type'),
    value: (row) => (row.kind === 'override' ? row.type : ''),
  },
  {
    id: 'value',
    label: t('services.unbound.overrides.columns.value'),
    value: (row) => (row.kind === 'override' ? row.value : ''),
  },
  {
    id: 'ttl',
    label: t('services.unbound.overrides.columns.ttl'),
    value: (row) => (row.kind === 'override' ? Number(row.ttl) || 0 : 0),
    hidden: true,
  },
  {
    id: 'description',
    label: t('services.unbound.overrides.columns.description'),
    value: (row) => row.description,
  },
])
const table = useDataTable({ rows, columns, rowKey: (row) => row.id })

const rowPath = (row: Row) =>
  editPath(
    row.kind === 'override' ? servicesPaths.unboundOverrides : servicesPaths.unboundAliases,
    row.id
  )
/** An alias's own host and domain; the override's, dimmed, where they are empty. */
const inherited = (row: Row, key: 'hostname' | 'domain') =>
  row.kind === 'alias' && !row[key] ? (byId.value.get(row.host)?.[key] ?? '') : ''

const value = (row: HostOverride) =>
  row.type === 'MX' && row.priority
    ? t('services.unbound.overrides.mx_value', { host: row.value, priority: row.priority })
    : row.value
</script>

<template>
  <ServicePage
    page="unbound"
    :control="serviceControl"
    :error="list.error"
    :retry="list.load"
    :apply="apply"
  >
    <UnboundGate />
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('services.unbound.overrides.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          :table="table"
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        >
          <SearchField v-model="search" />
          <template #tools>
            <CsvImportExport
              v-if="hasCsv"
              :importer="store.importCsv"
              :exporter="store.exportCsv"
              :no-export="list.rows.length === 0"
            />
          </template>
        </TableToolbar>
      </template>
      <DataTable
        :table="table"
        :caption="$t('services.unbound.overrides.caption')"
        :to="rowPath"
        :loading="list.loading"
        :children="aliasRows"
      >
        <template #cell="{ id, row, to }">
          <BTh
            v-if="id === 'host'"
            scope="row"
            :class="{ 'ps-4': row.kind === 'alias' }"
          >
            <FontAwesomeIcon
              v-if="row.kind === 'alias'"
              :icon="faTurnUp"
              :rotation="90"
              class="me-2 text-body-secondary"
              aria-hidden="true"
            />
            <StatusDot :status="enabledStatus(isActive(row))" />
            <RowLink :to="to">
              <span
                v-if="inherited(row, 'hostname')"
                class="text-body-secondary"
                >{{ inherited(row, 'hostname') }}</span
              >
              <template v-else>{{ row.hostname || '*' }}</template>
            </RowLink>
            <BBadge
              v-if="row.kind === 'alias'"
              variant="secondary"
              class="ms-2"
              >{{ $t('services.unbound.overrides.alias') }}</BBadge
            >
          </BTh>
          <BTd v-else-if="id === 'domain'">
            <span
              v-if="inherited(row, 'domain')"
              class="text-body-secondary"
              >{{ inherited(row, 'domain') }}</span
            >
            <template v-else>{{ row.domain }}</template>
          </BTd>
          <!-- An alias answers with its override's record: no type, value or TTL of its own. -->
          <BTd v-else-if="id === 'type'">{{ row.kind === 'override' ? row.type : '' }}</BTd>
          <BTd
            v-else-if="id === 'value'"
            class="text-break"
            >{{ row.kind === 'override' ? value(row) : '' }}</BTd
          >
          <BTd v-else-if="id === 'ttl'">{{ row.kind === 'override' ? row.ttl || '–' : '' }}</BTd>
          <BTd v-else>{{ row.description }}</BTd>
        </template>
        <template #empty>
          <EmptyState
            v-if="search"
            :text="$t('services.common.no_matches')"
          />
        </template>
      </DataTable>
      <!-- How overrides behave matters once there are some. -->
      <Notice
        v-if="list.rows.length > 0"
        class="mt-3 mb-0"
      >
        {{ $t('services.unbound.overrides.notice') }}
      </Notice>
      <template #add>
        <AddButton :to="createPath(servicesPaths.unboundOverrides)">
          {{ $t('services.unbound.overrides.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </ServicePage>
</template>
