<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useTranslation } from 'i18next-vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import SearchField from '@/features/app/components/form/SearchField.vue'
import InterfaceBadge from '@/features/app/components/interfaces/InterfaceBadge.vue'
import InterfaceMultiselect from '@/features/app/components/interfaces/InterfaceMultiselect.vue'
import { useNetworkInterfaceColors } from '@/features/app/components/interfaces/useNetworkInterfaceColors'
import DataTable from '@/features/app/components/table/LegacyDataTable.vue'
import EmptyState from '@/features/app/components/table/EmptyState.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useDataTable, type DataColumn } from '@/features/app/components/table/useDataTable'
import { formatDateTime, formatNumber } from '@/lib/format'
import ServicePage from '../../../components/ServicePage.vue'
import { editPath, servicesPaths } from '../../../paths'
import { useKeaServiceStore } from '../../stores/service'
import Dhcpv4Gate from '../components/Dhcpv4Gate.vue'
import { leaseStateKey, leaseStatus, leaseTypeKey } from '../leaseText'
import { useKeaLeases4Store, type Lease4 } from '../stores/leases'

/** The leases Kea holds: unbounded, so sorted, paged, searched and filtered by interface. */
const { list } = useKeaLeases4Store()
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
      [row.ip, row.hostname, row.mac, row.clientId, row.vendor].some((text) =>
        text.toLowerCase().includes(needle.value)
      )
  )
)

const columns = computed((): DataColumn<Lease4>[] => [
  {
    id: 'ip',
    label: t('services.kea.dhcpv4.leases.columns.ip'),
    value: (row) => row.ip,
    fixed: true,
  },
  {
    id: 'hostname',
    label: t('services.kea.dhcpv4.leases.columns.hostname'),
    value: (row) => row.hostname,
  },
  {
    id: 'interface',
    label: t('services.kea.dhcpv4.leases.columns.interface'),
    value: (row) => row.interface,
  },
  {
    id: 'type',
    label: t('services.kea.dhcpv4.leases.columns.type'),
    value: (row) => t(leaseTypeKey(row.reserved)),
  },
  {
    id: 'state',
    label: t('services.kea.dhcpv4.leases.columns.state'),
    value: (row) => t(leaseStateKey(row.state)),
  },
  {
    id: 'mac',
    label: t('services.kea.dhcpv4.leases.columns.mac'),
    value: (row) => row.mac,
    hidden: true,
  },
  {
    id: 'client_id',
    label: t('services.kea.dhcpv4.leases.columns.client_id'),
    value: (row) => row.clientId,
    hidden: true,
  },
  {
    id: 'lifetime',
    label: t('services.kea.dhcpv4.leases.columns.lifetime'),
    value: (row) => row.lifetime,
    hidden: true,
  },
  {
    id: 'expires',
    label: t('services.kea.dhcpv4.leases.columns.expires'),
    value: (row) => row.expires,
    hidden: true,
  },
])
const table = useDataTable({ rows, columns, rowKey: (row) => row.id })

const filtered = computed(() => search.value !== '' || picked.value.length > 0)
</script>

<template>
  <ServicePage
    page="keaDhcpv4"
    :control="control"
    :error="list.error"
    :retry="list.load"
  >
    <Dhcpv4Gate />
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('services.kea.dhcpv4.leases.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          :table="table"
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        >
          <SearchField v-model="search" />
          <InterfaceMultiselect
            id="kea4-leases-interfaces"
            v-model="picked"
            :options="interfaces"
            :placeholder="$t('services.kea.dhcpv4.leases.all_interfaces')"
            small
          />
        </TableToolbar>
      </template>
      <DataTable
        :table="table"
        :caption="$t('services.kea.dhcpv4.leases.caption')"
        :to="(row) => editPath(servicesPaths.keaDhcpv4Leases, row.id)"
        :loading="list.loading"
      >
        <template #cell="{ id, row, to }">
          <BTh
            v-if="id === 'ip'"
            scope="row"
          >
            <StatusDot :status="leaseStatus(row.state)" />
            <RowLink :to="to">{{ row.ip }}</RowLink>
          </BTh>
          <BTd v-else-if="id === 'hostname'">{{ row.hostname }}</BTd>
          <BTd v-else-if="id === 'interface'">
            <InterfaceBadge
              v-if="row.interface"
              :name="row.interface"
            />
          </BTd>
          <BTd v-else-if="id === 'type'">{{ $t(leaseTypeKey(row.reserved)) }}</BTd>
          <BTd v-else-if="id === 'state'">{{ $t(leaseStateKey(row.state)) }}</BTd>
          <BTd v-else-if="id === 'mac'">{{ row.mac }}</BTd>
          <BTd v-else-if="id === 'client_id'">{{ row.clientId }}</BTd>
          <BTd v-else-if="id === 'lifetime'">{{ formatNumber(row.lifetime) }}</BTd>
          <BTd v-else>{{ formatDateTime(row.expires) }}</BTd>
        </template>
        <template #empty>
          <EmptyState
            v-if="filtered"
            :text="$t('services.common.no_matches')"
          />
        </template>
      </DataTable>
    </TableContainer>
  </ServicePage>
</template>
