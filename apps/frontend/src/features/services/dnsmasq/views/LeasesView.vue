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
import type { RowStatus } from '@/features/app/components/table/status'
import { useDataTable, type DataColumn } from '@/features/app/components/table/useDataTable'
import { formatDateTime } from '@/lib/format'
import { msg } from '@shared/i18n/message'
import ServicePage from '../../components/ServicePage.vue'
import { editPath, servicesPaths } from '../../paths'
import DnsmasqGate from '../components/DnsmasqGate.vue'
import { useDnsmasqLeasesStore, type Lease } from '../stores/leases'
import { useDnsmasqServiceStore } from '../stores/service'

/** The leases dnsmasq handed out: unbounded, so sorted, paged, searched and filtered by interface. */
const { list } = useDnsmasqLeasesStore()
const { control } = useDnsmasqServiceStore()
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

const typeText = (lease: Lease) =>
  lease.reserved
    ? t('services.dnsmasq.leases.types.static')
    : t('services.dnsmasq.leases.types.dynamic')
/** Green for an address a host entry reserves. */
const status = (lease: Lease): RowStatus =>
  lease.reserved
    ? { severity: 'success', label: msg('services.dnsmasq.leases.types.static') }
    : { severity: 'secondary', label: msg('services.dnsmasq.leases.types.dynamic') }
const expiry = (lease: Lease) =>
  lease.expires ? formatDateTime(lease.expires) : t('services.dnsmasq.leases.never')

const columns = computed((): DataColumn<Lease>[] => [
  {
    id: 'ip',
    label: t('services.dnsmasq.leases.columns.ip'),
    value: (row) => row.ip,
    fixed: true,
  },
  {
    id: 'hostname',
    label: t('services.dnsmasq.leases.columns.hostname'),
    value: (row) => row.hostname,
  },
  {
    id: 'interface',
    label: t('services.dnsmasq.leases.columns.interface'),
    value: (row) => row.interface,
  },
  { id: 'type', label: t('services.dnsmasq.leases.columns.type'), value: typeText },
  {
    id: 'expires',
    label: t('services.dnsmasq.leases.columns.expires'),
    // Leases that never run out sort last.
    value: (row) => row.expires || Number.MAX_SAFE_INTEGER,
  },
  {
    id: 'mac',
    label: t('services.dnsmasq.leases.columns.mac'),
    value: (row) => row.mac,
    hidden: true,
  },
  {
    id: 'iaid',
    label: t('services.dnsmasq.leases.columns.iaid'),
    value: (row) => row.iaid,
    hidden: true,
  },
  {
    id: 'duid',
    label: t('services.dnsmasq.leases.columns.duid'),
    value: (row) => row.clientId,
    hidden: true,
  },
])
const table = useDataTable({ rows, columns, rowKey: (row) => row.id })

const filtered = computed(() => search.value !== '' || picked.value.length > 0)
</script>

<template>
  <ServicePage
    page="dnsmasq"
    :control="control"
    :error="list.error"
    :retry="list.load"
  >
    <DnsmasqGate />
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('services.dnsmasq.leases.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          :table="table"
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        >
          <SearchField v-model="search" />
          <InterfaceMultiselect
            id="dnsmasq-leases-interfaces"
            v-model="picked"
            :options="interfaces"
            :placeholder="$t('services.dnsmasq.leases.all_interfaces')"
            small
          />
        </TableToolbar>
      </template>
      <DataTable
        :table="table"
        :caption="$t('services.dnsmasq.leases.caption')"
        :to="(row) => editPath(servicesPaths.dnsmasqLeases, row.id)"
        :loading="list.loading"
      >
        <template #cell="{ id, row, to }">
          <BTh
            v-if="id === 'ip'"
            scope="row"
          >
            <StatusDot :status="status(row)" />
            <RowLink :to="to">{{ row.ip }}</RowLink>
          </BTh>
          <BTd v-else-if="id === 'hostname'">{{ row.hostname }}</BTd>
          <BTd v-else-if="id === 'interface'">
            <InterfaceBadge
              v-if="row.interface"
              :name="row.interface"
            />
          </BTd>
          <BTd v-else-if="id === 'type'">{{ typeText(row) }}</BTd>
          <BTd v-else-if="id === 'expires'">{{ expiry(row) }}</BTd>
          <BTd v-else-if="id === 'mac'">{{ row.mac }}</BTd>
          <BTd v-else-if="id === 'iaid'">{{ row.iaid }}</BTd>
          <BTd v-else>{{ row.clientId }}</BTd>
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
