<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useTranslation } from 'i18next-vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import InterfaceBadge from '@/features/app/components/interfaces/InterfaceBadge.vue'
import InterfaceMultiselect from '@/features/app/components/interfaces/InterfaceMultiselect.vue'
import { useNetworkInterfaceColors } from '@/features/app/components/interfaces/useNetworkInterfaceColors'
import DataTable from '@/features/app/components/table/DataTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useColumns, type DataColumn } from '@/features/app/components/table/useColumns'
import { formatDateTime, formatNumber } from '@/lib/format'
import ServicePage from '../../../components/ServicePage.vue'
import { editPath, servicesPaths } from '../../../paths'
import { useKeaServiceStore } from '../../stores/service'
import Dhcpv6Gate from '../components/Dhcpv6Gate.vue'
import { leaseStateKey, leaseStatus, leaseTypeKey } from '../leaseText'
import { useKeaLeases6Store, type Lease6 } from '../stores/leases'

/**
 * The DHCPv6 leases Kea holds, addresses and delegated prefixes: unbounded, so
 * sorted, paged, searched and filtered by interface.
 */
const { list } = useKeaLeases6Store()
const { control } = useKeaServiceStore()
const { t } = useTranslation()
onMounted(() => void list.load())

const search = ref('')
const picked = ref<string[]>([])

const interfaces = computed(() =>
  [...new Set(list.rows.map((row) => row.interface).filter(Boolean))].sort()
)
useNetworkInterfaceColors(interfaces)

const needle = computed(() => search.value.trim().toLowerCase())
const rows = computed(() =>
  list.rows.filter(
    (row) =>
      (picked.value.length === 0 || picked.value.includes(row.interface)) &&
      [row.ip, row.hostname, row.duid, row.mac, row.vendor].some((text) =>
        text.toLowerCase().includes(needle.value)
      )
  )
)

const columns = computed((): DataColumn<Lease6>[] => [
  {
    key: 'ip',
    title: t('services.kea.dhcpv6.leases.columns.ip'),
    rowHeader: true,
  },
  {
    key: 'hostname',
    title: t('services.kea.dhcpv6.leases.columns.hostname'),
  },
  {
    key: 'interface',
    title: t('services.kea.dhcpv6.leases.columns.interface'),
  },
  {
    key: 'type',
    title: t('services.kea.dhcpv6.leases.columns.type'),
    value: (row) => t(leaseTypeKey(row.reserved)),
  },
  {
    key: 'state',
    title: t('services.kea.dhcpv6.leases.columns.state'),
    value: (row) => t(leaseStateKey(row.state)),
  },
  {
    key: 'length',
    title: t('services.kea.dhcpv6.leases.columns.length'),
    value: (row) => row.prefixLength,
    hidden: true,
  },
  {
    key: 'kind',
    title: t('services.kea.dhcpv6.leases.columns.kind'),
    value: (row) => row.type,
    hidden: true,
  },
  {
    key: 'duid',
    title: t('services.kea.dhcpv6.leases.columns.duid'),
    hidden: true,
    cellProps: { class: 'text-break' },
  },
  {
    key: 'iaid',
    title: t('services.kea.dhcpv6.leases.columns.iaid'),
    hidden: true,
  },
  {
    key: 'mac',
    title: t('services.kea.dhcpv6.leases.columns.mac'),
    hidden: true,
  },
  {
    key: 'lifetime',
    title: t('services.kea.dhcpv6.leases.columns.lifetime'),
    hidden: true,
  },
  {
    key: 'expires',
    title: t('services.kea.dhcpv6.leases.columns.expires'),
    hidden: true,
  },
])
const table = useColumns(columns)

</script>

<template>
  <ServicePage
    page="keaDhcpv6"
    :control="control"
    :error="list.error"
    :retry="list.load"
  >
    <Dhcpv6Gate />
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('services.kea.dhcpv6.leases.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          :table="table"
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        >
          <SearchField v-model="search" />
          <InterfaceMultiselect
            id="kea6-leases-interfaces"
            v-model="picked"
            :options="interfaces"
            :placeholder="$t('services.kea.dhcpv6.leases.all_interfaces')"
            small
          />
        </TableToolbar>
      </template>
      <DataTable
        :headers="table.headers"
        :items="rows"
        item-value="id"
        :caption="$t('services.kea.dhcpv6.leases.caption')"
        :to="(row) => editPath(servicesPaths.keaDhcpv6Leases, row.id)"
        :loading="list.loading"
      >
        <template #item.ip="{ item: row, to }">
          <StatusDot :status="leaseStatus(row.state)" />
          <RowLink :to="to">{{ row.ip }}</RowLink>
        </template>
        <template #item.interface="{ item: row }">
          <InterfaceBadge
            v-if="row.interface"
            :name="row.interface"
          />
        </template>
        <template #item.type="{ item: row }">
          {{ $t(leaseTypeKey(row.reserved)) }}
        </template>
        <template #item.state="{ item: row }">
          {{ $t(leaseStateKey(row.state)) }}
        </template>
        <template #item.lifetime="{ item: row }">
          {{ formatNumber(row.lifetime) }}
        </template>
        <template #item.expires="{ item: row }">
          {{ formatDateTime(row.expires) }}
        </template>
      </DataTable>
    </TableContainer>
  </ServicePage>
</template>
