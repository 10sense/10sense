<script setup lang="ts">
import { computed, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import { watchDebounced } from '@vueuse/core'
import { BFormInput, BTd, BTh } from 'bootstrap-vue-next'
import DateField from '@/features/app/components/form/DateField.vue'
import InterfaceSelect from '@/features/app/components/interfaces/InterfaceSelect.vue'
import DataTable from '@/features/app/components/table/LegacyDataTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableTools from '@/features/app/components/table/TableTools.vue'
import { useDataTable, type DataColumn } from '@/features/app/components/table/useDataTable'
import { formatBytes, formatDateTime, formatPercent } from '@/lib/format'
import FilterBar from '@/features/app/components/filter/FilterBar.vue'
import FilterField from '@/features/app/components/filter/FilterField.vue'
import InsightGate from '../components/InsightGate.vue'
import ReportingPage from '../components/ReportingPage.vue'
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
const retry = async () => {
  await insight.source.load()
  await refresh()
}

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
    id: 'service',
    label: t('reporting.insight.details.columns.service'),
    value: (row) => row.service,
    fixed: true,
  },
  {
    id: 'source',
    label: t('reporting.insight.details.columns.source'),
    value: (row) => row.source,
  },
  {
    id: 'destination',
    label: t('reporting.insight.details.columns.destination'),
    value: (row) => row.destination,
  },
  { id: 'bytes', label: t('reporting.insight.details.columns.bytes'), value: (row) => row.bytes },
  {
    id: 'lastSeen',
    label: t('reporting.insight.details.columns.last_seen'),
    value: (row) => row.lastSeen ?? 0,
  },
  { id: 'share', label: t('reporting.insight.details.columns.share'), value: (row) => row.share },
])
const table = useDataTable<Flow>({ rows: () => store.list.rows, columns, rowKey: ({ id }) => id })

const cells: Record<string, (row: Flow) => string> = {
  source: (row) => row.source,
  destination: (row) => row.destination,
  bytes: (row) => formatBytes(row.bytes),
  lastSeen: (row) => (row.lastSeen === null ? '' : formatDateTime(row.lastSeen)),
  share: (row) => formatPercent(row.share),
}
</script>

<template>
  <ReportingPage
    page="insight"
    :error="insight.source.error ?? insight.active.error ?? store.list.error"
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
          <BFormInput
            id="insight-port"
            v-model="store.filters.port"
            size="sm"
            autocomplete="off"
          />
        </FilterField>
        <FilterField
          id="insight-destination"
          :label="$t('reporting.insight.details.filters.destination')"
        >
          <BFormInput
            id="insight-destination"
            v-model="store.filters.destination"
            size="sm"
            autocomplete="off"
          />
        </FilterField>
        <FilterField
          id="insight-source"
          :label="$t('reporting.insight.details.filters.source')"
        >
          <BFormInput
            id="insight-source"
            v-model="store.filters.source"
            size="sm"
            autocomplete="off"
          />
        </FilterField>
      </FilterBar>
      <StatCards
        :stats="stats"
        :loading="store.list.loading"
      />
      <DataTable
        :table="table"
        :caption="$t('reporting.insight.details.caption')"
        :to="(row) => detailPath(reportingPaths.insightDetails, row.id)"
        :loading="store.list.loading"
        :empty-text="$t('reporting.insight.details.empty')"
      >
        <template #cell="{ id, row, to }">
          <BTh
            v-if="id === 'service'"
            scope="row"
            class="fw-normal"
          >
            <RowLink :to="to">{{ row.service || $t('reporting.common.other') }}</RowLink>
          </BTh>
          <BTd v-else>{{ cells[id]?.(row) }}</BTd>
        </template>
      </DataTable>
    </InsightGate>
  </ReportingPage>
</template>
