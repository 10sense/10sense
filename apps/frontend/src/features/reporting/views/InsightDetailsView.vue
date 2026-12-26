<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import { watchDebounced } from '@vueuse/core'
import DateField from '../components/DateField.vue'
import InterfaceSelect from '../components/InterfaceSelect.vue'
import DataTable from '@/features/app/components/table/DataTable.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableTools from '@/features/app/components/table/TableTools.vue'
import { useColumns, type DataColumn } from '@/features/app/components/table/useColumns'
import { formatBytes, formatDateTime, formatPercent } from '@/lib/format'
import FilterBar from '@/features/app/components/filter/FilterBar.vue'
import FilterField from '@/features/app/components/filter/FilterField.vue'
import InsightGate from '../components/InsightGate.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import StatCards from '../components/StatCards.vue'
import { useInsightInterfaces } from '../composables/useInsightInterfaces'
import { detailPath, reportingPaths } from '../paths'
import { useInsightStore } from '../stores/insight'
import { dayEnd, dayStart, useInsightDetailsStore, type Flow } from '../stores/insightDetails'

const insight = useInsightStore()
const store = useInsightDetailsStore()
const { t } = useTranslation()

const interfaces = useInsightInterfaces()

/** Loads at once, as the gate finds out whether there is anything; it is no use only when off. */
const isOn = computed(() => insight.source.data?.isCollecting !== false)
const load = async () => {
  if (isOn.value) await store.list.load()
}
const loadInterfaces = async () => {
  const { from, to } = store.filters
  if (isOn.value) await insight.active.load(dayStart(from), dayEnd(to))
}
watch([isOn, () => store.filters.from, () => store.filters.to], loadInterfaces, {
  immediate: true,
})
watch(isOn, load, { immediate: true })
watchDebounced(() => ({ ...store.filters }), load, { debounce: 400 })
const refresh = () => Promise.all([loadInterfaces(), load()])
/** The tab reports what the filters need, the frame its flows. */
const error = computed(() => insight.source.error ?? insight.active.error)
const retry = async () => {
  await insight.source.load()
  await loadInterfaces()
}

/** The firewall filters: a search without hits is not a list without flows. */
const isFiltered = computed(() => {
  const { device, port, destination, source } = store.filters
  return [device, port, destination, source].some((value) => value.trim() !== '')
})
/**
 * Once a filter was used the table stays: the list's answer is to the filters
 * of its request, which are no longer those of the form when one is cleared.
 */
const wasFiltered = shallowRef(false)
watch(isFiltered, (filtered) => (wasFiltered.value ||= filtered), { immediate: true })
const empty = computed(() =>
  wasFiltered.value && store.list.empty !== null ? false : store.list.empty
)

const stats = computed(() => [
  {
    label: t('reporting.insight.details.total'),
    // Not 0 before it is known.
    value:
      store.list.loading && store.list.rows.length === 0
        ? undefined
        : formatBytes(store.list.rows.reduce((sum, { bytes }) => sum + bytes, 0)),
  },
])

const columns = computed((): DataColumn<Flow>[] => [
  {
    key: 'service',
    title: t('reporting.insight.details.columns.service'),
    rowHeader: true,
    cellProps: { class: 'font-weight-regular' },
  },
  {
    key: 'source',
    title: t('reporting.insight.details.columns.source'),
  },
  {
    key: 'destination',
    title: t('reporting.insight.details.columns.destination'),
  },
  { key: 'bytes', title: t('reporting.insight.details.columns.bytes') },
  {
    key: 'lastSeen',
    title: t('reporting.insight.details.columns.last_seen'),
    value: (row) => row.lastSeen ?? 0,
  },
  { key: 'share', title: t('reporting.insight.details.columns.share') },
])
const table = useColumns(columns)

const cells: Record<string, (row: Flow) => string> = {
  source: (row) => row.source,
  destination: (row) => row.destination,
  bytes: (row) => formatBytes(row.bytes),
  lastSeen: (row) => (row.lastSeen === null ? '' : formatDateTime(row.lastSeen)),
  share: (row) => formatPercent(row.share),
}
</script>

<template>
  <TabPage
    :error="error"
    :retry="retry"
  >
    <InsightGate>
      <FilterBar>
        <FilterField
          id="insight-from"
          :label="$t('reporting.common.date_from')"
        >
          <DateField
            id="insight-from"
            v-model="store.filters.from"
            :max="store.filters.to"
          />
        </FilterField>
        <FilterField
          id="insight-to"
          :label="$t('reporting.common.date_to')"
        >
          <DateField
            id="insight-to"
            v-model="store.filters.to"
            :min="store.filters.from"
          />
        </FilterField>
        <FilterField
          id="insight-interface"
          :label="$t('reporting.common.interface')"
        >
          <InterfaceSelect
            id="insight-interface"
            v-model="store.filters.device"
            :options="interfaces.optionsWith(store.filters.device)"
            :placeholder="$t('reporting.common.all_interfaces')"
            small
          />
        </FilterField>
        <template #end>
          <TableTools
            :table="table"
            refreshable
            :loading="store.list.loading"
            @refresh="refresh"
          />
        </template>
      </FilterBar>
      <FilterBar>
        <FilterField
          id="insight-port"
          :label="$t('reporting.insight.details.filters.port')"
        >
          <v-text-field
            id="insight-port"
            v-model="store.filters.port"
            autocomplete="off"
          />
        </FilterField>
        <FilterField
          id="insight-destination"
          :label="$t('reporting.insight.details.filters.destination')"
        >
          <v-text-field
            id="insight-destination"
            v-model="store.filters.destination"
            autocomplete="off"
          />
        </FilterField>
        <FilterField
          id="insight-source"
          :label="$t('reporting.insight.details.filters.source')"
        >
          <v-text-field
            id="insight-source"
            v-model="store.filters.source"
            autocomplete="off"
          />
        </FilterField>
      </FilterBar>
      <StatCards
        :stats="stats"
        :loading="store.list.loading"
        :failed="!!(store.list.error ?? error)"
      />
      <TableContainer
        :empty="empty"
        :error="store.list.error"
        :retry="load"
      >
        <template #empty>{{ $t('reporting.insight.details.empty') }}</template>
        <DataTable
          :headers="table.headers"
          :items="store.list.rows"
          item-value="id"
          :caption="$t('reporting.insight.details.caption')"
          :to="(row) => detailPath(reportingPaths.insightDetails, row.id)"
          :loading="store.list.loading"
        >
          <template #item.service="{ item: row, to }">
            <RowLink :to="to">{{ row.service || $t('reporting.common.other') }}</RowLink>
          </template>
          <!-- The cells of plain text, as `cells` formats them. -->
          <template
            v-for="(format, key) in cells"
            :key="key"
            #[`item.${key}`]="{ item: row }"
          >
            {{ format(row) }}
          </template>
        </DataTable>
      </TableContainer>
    </InsightGate>
  </TabPage>
</template>
