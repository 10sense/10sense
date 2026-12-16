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
import type { RowStatus } from '@/features/app/components/table/status'
import { useColumns, type DataColumn } from '@/features/app/components/table/useColumns'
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
    key: 'ip',
    title: t('services.dnsmasq.leases.columns.ip'),
    rowHeader: true,
  },
  {
    key: 'hostname',
    title: t('services.dnsmasq.leases.columns.hostname'),
  },
  {
    key: 'interface',
    title: t('services.dnsmasq.leases.columns.interface'),
  },
  { key: 'type', title: t('services.dnsmasq.leases.columns.type'), value: typeText },
  {
    key: 'expires',
    title: t('services.dnsmasq.leases.columns.expires'),
    // Leases that never run out sort last.
    value: (row) => row.expires || Number.MAX_SAFE_INTEGER,
  },
  {
    key: 'mac',
    title: t('services.dnsmasq.leases.columns.mac'),
    hidden: true,
  },
  {
    key: 'iaid',
    title: t('services.dnsmasq.leases.columns.iaid'),
    hidden: true,
  },
  {
    key: 'duid',
    title: t('services.dnsmasq.leases.columns.duid'),
    value: (row) => row.clientId,
    hidden: true,
  },
])
const table = useColumns(columns)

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
        :headers="table.headers"
        :items="rows"
        item-value="id"
        :caption="$t('services.dnsmasq.leases.caption')"
        :to="(row) => editPath(servicesPaths.dnsmasqLeases, row.id)"
        :loading="list.loading"
      >
        <template #item.ip="{ item: row, to }">
          <StatusDot :status="status(row)" />
          <RowLink :to="to">{{ row.ip }}</RowLink>
        </template>
        <template #item.interface="{ item: row }">
          <InterfaceBadge
            v-if="row.interface"
            :name="row.interface"
          />
        </template>
        <template #item.type="{ item: row }">
          {{ typeText(row) }}
        </template>
        <template #item.expires="{ item: row }">
          {{ expiry(row) }}
        </template>
      </DataTable>
    </TableContainer>
  </ServicePage>
</template>
