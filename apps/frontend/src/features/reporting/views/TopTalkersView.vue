<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import { useBackgroundPoll } from '@/features/app/composables/useBackgroundPoll'
import SearchField from '@/features/app/components/form/SearchField.vue'
import InterfaceBadge from '@/features/app/components/interfaces/InterfaceBadge.vue'
import InterfaceMultiselect from '@/features/app/components/interfaces/InterfaceMultiselect.vue'
import { useNetworkInterfaceColors } from '@/features/app/components/interfaces/useNetworkInterfaceColors'
import DataTable from '@/features/app/components/table/DataTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useColumns, type DataColumn } from '@/features/app/components/table/useColumns'
import { formatBitrate, formatBytes, formatDateTime } from '@/lib/format'
import TabPage from '@/features/app/components/TabPage.vue'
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

/** The rates' error only while they are what is missing: they are not polled here after that. */
const error = computed(() => (store.isLoaded ? null : store.error) ?? store.hostsError)

async function poll() {
  if (!store.isLoaded) await store.pollRates()
  await store.pollHosts(store.interfaces.map(({ id }) => id))
}
// Measuring takes longer, so it goes on all the time, as upstream does.
useBackgroundPoll(poll, 2000, { fromStart: true })

const isRefreshing = ref(false)
async function refresh() {
  isRefreshing.value = true
  await poll()
  isRefreshing.value = false
}

const columns = computed((): DataColumn<Talker>[] => [
  {
    key: 'address',
    title: t('reporting.traffic.top_talkers.columns.address'),
    rowHeader: true,
    cellProps: { class: 'font-weight-regular' },
  },
  {
    key: 'interface',
    title: t('reporting.traffic.top_talkers.columns.interface'),
    value: (row) => row.interfaceName,
  },
  { key: 'in', title: t('reporting.traffic.top_talkers.columns.in') },
  { key: 'out', title: t('reporting.traffic.top_talkers.columns.out') },
  {
    key: 'totalIn',
    title: t('reporting.traffic.top_talkers.columns.total_in'),
  },
  {
    key: 'totalOut',
    title: t('reporting.traffic.top_talkers.columns.total_out'),
  },
  {
    key: 'maxIn',
    title: t('reporting.traffic.top_talkers.columns.max_in'),
    hidden: true,
  },
  {
    key: 'maxOut',
    title: t('reporting.traffic.top_talkers.columns.max_out'),
    hidden: true,
  },
  {
    key: 'hostname',
    title: t('reporting.traffic.top_talkers.columns.hostname'),
    hidden: true,
  },
  {
    key: 'lastSeen',
    title: t('reporting.traffic.top_talkers.columns.last_seen'),
    hidden: true,
  },
])
const table = useColumns(columns)
/**
 * No host seen yet, whatever the search; null until the hosts were measured
 * once. Once one was seen the table stays, as the poll may find none for a while.
 */
const wasSeen = shallowRef(false)
watch(
  () => store.talkers.length > 0,
  (some) => (wasSeen.value ||= some),
  { immediate: true }
)
const empty = computed(() =>
  store.hostsLoaded ? !wasSeen.value && store.talkers.length === 0 : null
)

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
  <TabPage
    :error="error"
    :retry="refresh"
  >
    <!-- Above the frame, not in it: Refresh and the filters stay when there is nothing to list. -->
    <TableToolbar
      :table="table"
      refreshable
      :loading="isRefreshing"
      @refresh="refresh"
    >
      <SearchField v-model="query" />
      <label
        for="top-talkers-interfaces"
        class="d-sr-only"
        >{{ $t('reporting.common.interface') }}</label
      >
      <InterfaceMultiselect
        id="top-talkers-interfaces"
        v-model="picked"
        width="18rem"
        :options="names"
        :placeholder="$t('reporting.common.all_interfaces')"
        small
      />
    </TableToolbar>
    <TableContainer :empty="empty">
      <template #empty>{{ $t('reporting.traffic.top_talkers.empty') }}</template>
      <DataTable
        :headers="table.headers"
        :items="rows"
        item-value="id"
        :caption="$t('reporting.traffic.top_talkers.caption')"
        :to="(row) => detailPath(reportingPaths.trafficTopTalkers, row.id)"
        :loading="!store.hostsLoaded && !store.error && !store.hostsError"
      >
        <template #item.address="{ item: row, to }">
          <RowLink :to="to">{{ row.address }}</RowLink>
        </template>
        <template #item.interface="{ item: row }">
          <InterfaceBadge :name="row.interfaceName" />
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
  </TabPage>
</template>
