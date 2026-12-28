<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useTranslation } from 'i18next-vue'
import type { DataTableSortItem as SortItem } from 'vuetify'
import ImportExport from '@/features/app/components/table/ImportExport.vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import DataTable from '@/features/app/components/table/DataTable.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useColumns, type DataColumn } from '@/features/app/components/table/useColumns'
import Notice from '@/features/app/components/Notice.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { createPath, editPath, servicesPaths } from '../../paths'
import UnboundGate from '../components/UnboundGate.vue'
import {
  fqdn,
  useUnboundOverridesStore,
  type HostAlias,
  type HostOverride,
} from '../stores/overrides'
import { mdiSubdirectoryArrowRight } from '@mdi/js'
import { msg } from '@shared/i18n/message'
import { useMessage } from '@/lib/useMessage'
import { useSystemInformationStore } from '@/store/systemInformation'

/**
 * Host overrides, each followed by its aliases (as upstream's tree since 26.7):
 * unbounded, so sorted, paged and searched by override.
 */
const store = useUnboundOverridesStore()
const { list } = store
const { t } = useTranslation()
const { render } = useMessage()
const system = useSystemInformationStore()

/** CSV import and export came with this version. */
const csvSince = '26.7.8'
const hasCsv = computed(() => system.atLeast(csvSince) === true)
/** Why there is no CSV; nothing while the version is being read for the first time. */
const csvHint = computed(() => {
  if (system.version) {
    return t('services.unbound.overrides.csv.too_old', {
      minimum: csvSince,
      version: system.version,
    })
  }
  if (!system.information.error) return undefined
  return render([
    msg('services.unbound.overrides.csv.needs_version', { minimum: csvSince }),
    ...system.information.error,
  ])
})

function refresh() {
  void list.load()
  void system.ensure()
}
onMounted(refresh)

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
    key: 'host',
    title: t('services.unbound.overrides.columns.host'),
    value: (row) => row.hostname,
    rowHeader: true,
  },
  {
    key: 'domain',
    title: t('services.unbound.overrides.columns.domain'),
  },
  {
    key: 'type',
    title: t('services.unbound.overrides.columns.type'),
    value: (row) => (row.kind === 'override' ? row.type : ''),
  },
  {
    key: 'value',
    title: t('services.unbound.overrides.columns.value'),
    value: (row) => (row.kind === 'override' ? row.value : ''),
    cellProps: { class: 'text-break' },
  },
  {
    key: 'ttl',
    title: t('services.unbound.overrides.columns.ttl'),
    value: (row) => (row.kind === 'override' ? Number(row.ttl) || 0 : 0),
    hidden: true,
  },
  {
    key: 'description',
    title: t('services.unbound.overrides.columns.description'),
  },
])
const table = useColumns(columns)

/**
 * The overrides sorted by the column chosen, each followed by its aliases: so
 * an alias stays under its override, the table sorts nothing itself.
 */
const sortBy = ref<SortItem[]>([])
const keepOrder = computed(() => Object.fromEntries(columns.value.map(({ key }) => [key, () => 0])))
const shownRows = computed((): Row[] => {
  const [by] = sortBy.value
  const column = by && columns.value.find(({ key }) => key === by.key)
  const valueOf = (row: Row): unknown =>
    typeof column?.value === 'function' ? column.value(row) : row[column?.key as keyof Row]
  const sorted = column
    ? [...rows.value].sort(
        (a, b) =>
          String(valueOf(a) ?? '').localeCompare(String(valueOf(b) ?? ''), undefined, {
            numeric: true,
          }) * (by.order === 'desc' ? -1 : 1)
      )
    : rows.value
  return sorted.flatMap((row) => [row, ...aliasRows(row)])
})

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
  <TabPage>
    <UnboundGate />
    <TableContainer
      :error="list.error"
      :empty="list.empty"
    >
      <template #empty>{{ $t('services.unbound.overrides.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          :table="table"
          refreshable
          :loading="list.loading"
          @refresh="refresh"
        >
          <SearchField v-model="search" />
          <template #tools>
            <ImportExport
              :importer="store.importCsv"
              :exporter="store.exportCsv"
              :no-export="list.rows.length === 0"
              :unavailable="!hasCsv"
              :hint="csvHint"
            />
          </template>
        </TableToolbar>
      </template>
      <DataTable
        :headers="table.headers"
        v-model:sort-by="sortBy"
        :items="shownRows"
        item-value="id"
        :row-enabled="isActive"
        :custom-key-sort="keepOrder"
        :caption="$t('services.unbound.overrides.caption')"
        :to="rowPath"
        :loading="list.loading"
      >
        <template #item.host="{ item: row, to }">
          <v-icon
            v-if="row.kind === 'alias'"
            :icon="mdiSubdirectoryArrowRight"
            class="ms-4 me-2 text-medium-emphasis"
            aria-hidden="true"
          />
          <RowLink
            :enabled="isActive(row)"
            :to="to"
          >
            <span
              v-if="inherited(row, 'hostname')"
              class="text-medium-emphasis"
              >{{ inherited(row, 'hostname') }}</span
            >
            <template v-else>{{ row.hostname || '*' }}</template>
          </RowLink>
          <v-status-chip
            v-if="row.kind === 'alias'"
            class="ms-2"
            >{{ $t('services.unbound.overrides.alias') }}</v-status-chip
          >
        </template>
        <template #item.domain="{ item: row }">
          <span
            v-if="inherited(row, 'domain')"
            class="text-medium-emphasis"
            >{{ inherited(row, 'domain') }}</span
          >
          <template v-else>{{ row.domain }}</template>
        </template>
        <template #item.type="{ item: row }">
          {{ row.kind === 'override' ? row.type : '' }}
        </template>
        <template #item.value="{ item: row }">
          {{ row.kind === 'override' ? value(row) : '' }}
        </template>
        <template #item.ttl="{ item: row }">
          {{ row.kind === 'override' ? row.ttl || '–' : '' }}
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
        <AddButton :to="createPath(servicesPaths.unboundAliases)">
          {{ $t('services.unbound.aliases.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </TabPage>
</template>
