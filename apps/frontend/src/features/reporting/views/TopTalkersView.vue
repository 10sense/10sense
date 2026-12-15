<script setup lang="ts">
import { computed, ref } from 'vue'
import { useTranslation } from 'i18next-vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import SearchField from '@/features/app/components/form/SearchField.vue'
import InterfaceBadge from '@/features/app/components/interfaces/InterfaceBadge.vue'
import InterfaceMultiselect from '@/features/app/components/interfaces/InterfaceMultiselect.vue'
import { useNetworkInterfaceColors } from '@/features/app/components/interfaces/useNetworkInterfaceColors'
import DataTable from '@/features/app/components/table/LegacyDataTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useDataTable, type DataColumn } from '@/features/app/components/table/useDataTable'
import { formatBitrate, formatBytes, formatDateTime } from '@/lib/format'
import ReportingPage from '../components/ReportingPage.vue'
import { usePolling } from '../composables/usePolling'
import { detailPath, reportingPaths } from '../paths'
import { useTrafficStore, type Talker } from '../stores/traffic'

const store = useTrafficStore()
const { t } = useTranslation()

const names = computed(() => store.interfaces.map(({ name }) => name))
useNetworkInterfaceColors(names)

const query = ref('')
const picked = ref<string[]>([])
const rows = computed(() => {
  const needle = query.value.trim().toLowerCase()
  return store.talkers.filter(
    ({ address, hostname, interfaceName }) =>
      (picked.value.length === 0 || picked.value.includes(interfaceName)) &&
      [address, hostname, interfaceName].some((text) => text.toLowerCase().includes(needle))
  )
})

async function poll() {
  if (!store.isLoaded) await store.pollRates()
  await store.pollHosts(store.interfaces.map(({ id }) => id))
}
// Measuring takes longer, so it goes on all the time, as upstream does.
usePolling(poll, 2000)

const isRefreshing = ref(false)
async function refresh() {
  isRefreshing.value = true
  await poll()
  isRefreshing.value = false
}

const columns = computed((): DataColumn<Talker>[] => [
  {
    id: 'address',
    label: t('reporting.traffic.top_talkers.columns.address'),
    value: (row) => row.address,
    fixed: true,
  },
  {
    id: 'interface',
    label: t('reporting.traffic.top_talkers.columns.interface'),
    value: (row) => row.interfaceName,
  },
  { id: 'in', label: t('reporting.traffic.top_talkers.columns.in'), value: (row) => row.in },
  { id: 'out', label: t('reporting.traffic.top_talkers.columns.out'), value: (row) => row.out },
  {
    id: 'totalIn',
    label: t('reporting.traffic.top_talkers.columns.total_in'),
    value: (row) => row.totalIn,
  },
  {
    id: 'totalOut',
    label: t('reporting.traffic.top_talkers.columns.total_out'),
    value: (row) => row.totalOut,
  },
  {
    id: 'maxIn',
    label: t('reporting.traffic.top_talkers.columns.max_in'),
    value: (row) => row.maxIn,
    hidden: true,
  },
  {
    id: 'maxOut',
    label: t('reporting.traffic.top_talkers.columns.max_out'),
    value: (row) => row.maxOut,
    hidden: true,
  },
  {
    id: 'hostname',
    label: t('reporting.traffic.top_talkers.columns.hostname'),
    value: (row) => row.hostname,
    hidden: true,
  },
  {
    id: 'lastSeen',
    label: t('reporting.traffic.top_talkers.columns.last_seen'),
    value: (row) => row.lastSeen,
    hidden: true,
  },
])
const table = useDataTable<Talker>({ rows, columns, rowKey: ({ id }) => id })
const isFiltered = computed(() => query.value.trim() !== '' || picked.value.length > 0)

const cells: Record<string, (row: Talker) => string> = {
  in: (row) => formatBitrate(row.in),
  out: (row) => formatBitrate(row.out),
  totalIn: (row) => formatBytes(row.totalIn),
  totalOut: (row) => formatBytes(row.totalOut),
  maxIn: (row) => formatBitrate(row.maxIn),
  maxOut: (row) => formatBitrate(row.maxOut),
  hostname: (row) => row.hostname || '–',
  lastSeen: (row) => formatDateTime(row.lastSeen),
}
</script>

<template>
  <ReportingPage
    page="traffic"
    :error="store.error ?? store.hostsError"
    :retry="refresh"
  >
    <TableToolbar
      :table="table"
      refreshable
      :loading="isRefreshing"
      @refresh="refresh"
    >
      <SearchField v-model="query" />
      <label
        for="top-talkers-interfaces"
        class="visually-hidden"
        >{{ $t('reporting.common.interface') }}</label
      >
      <InterfaceMultiselect
        id="top-talkers-interfaces"
        v-model="picked"
        class="interfaces"
        :options="names"
        :placeholder="$t('reporting.common.all_interfaces')"
        small
      />
    </TableToolbar>
    <DataTable
      :table="table"
      :caption="$t('reporting.traffic.top_talkers.caption')"
      :to="(row) => detailPath(reportingPaths.trafficTopTalkers, row.id)"
      :loading="!store.hostsLoaded && !store.error && !store.hostsError"
      :empty-text="
        isFiltered ? $t('reporting.common.no_matches') : $t('reporting.traffic.top_talkers.empty')
      "
    >
      <template #cell="{ id, row, to }">
        <BTh
          v-if="id === 'address'"
          scope="row"
          class="fw-normal"
        >
          <RowLink :to="to">{{ row.address }}</RowLink>
        </BTh>
        <BTd v-else-if="id === 'interface'"><InterfaceBadge :name="row.interfaceName" /></BTd>
        <BTd v-else>{{ cells[id]?.(row) }}</BTd>
      </template>
    </DataTable>
  </ReportingPage>
</template>

<style scoped>
.interfaces {
  width: 18rem;
}
</style>
