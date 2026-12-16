<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useTranslation } from 'i18next-vue'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import DataTable from '@/features/app/components/table/DataTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useColumns, type DataColumn } from '@/features/app/components/table/useColumns'
import { formatBytes, formatDateTime } from '@/lib/format'
import { useMessage } from '@/lib/useMessage'
import VpnPage from '../../components/VpnPage.vue'
import { editPath, vpnPaths } from '../../paths'
import { useOpenvpnSessionsStore, type OpenvpnSession } from '../stores/openvpnSessions'

/** OpenVPN's instances and connected clients: sorted, paged, searched and filtered by type. */
const { list } = useOpenvpnSessionsStore()
const { t } = useTranslation()
const { render } = useMessage()
onMounted(() => void list.load())

const search = ref('')
const type = ref('')

const typeOf = (session: OpenvpnSession) => render(session.type)
const since = (session: OpenvpnSession) =>
  session.connectedAt === null ? session.connectedSince : formatDateTime(session.connectedAt)
const bytes = (value: number | null) => (value === null ? '' : formatBytes(value))

const typeOptions = computed(() => [
  {
    value: '',
    label: t('vpn.status.filter_all', { label: t('vpn.status.openvpn.filter.label') }),
  },
  ...[...new Set(list.rows.map(typeOf))].sort().map((value) => ({ value, label: value })),
])

const needle = computed(() => search.value.trim().toLowerCase())
const rows = computed(() =>
  list.rows.filter(
    (row) =>
      (type.value === '' || typeOf(row) === type.value) &&
      [row.name, row.commonName, row.username, row.realAddress, row.virtualAddress, row.virtualIpv6]
        .join(' ')
        .toLowerCase()
        .includes(needle.value)
  )
)

const columns = computed((): DataColumn<OpenvpnSession>[] => [
  {
    key: 'name',
    title: t('vpn.status.openvpn.fields.name'),
    rowHeader: true,
    cellProps: { class: 'text-no-wrap' },
  },
  { key: 'type', title: t('vpn.status.openvpn.fields.type'), value: typeOf },
  {
    key: 'common_name',
    title: t('vpn.status.openvpn.fields.common_name'),
    value: (row) => row.commonName,
  },
  {
    key: 'username',
    title: t('vpn.status.openvpn.fields.username'),
    hidden: true,
  },
  {
    key: 'real_address',
    title: t('vpn.status.openvpn.fields.real_address'),
    value: (row) => row.realAddress,
    cellProps: { class: 'text-mono' },
  },
  {
    key: 'virtual_address',
    title: t('vpn.status.openvpn.fields.virtual_address'),
    value: (row) => row.virtualAddress,
    cellProps: { class: 'text-mono' },
  },
  {
    key: 'virtual_ipv6',
    title: t('vpn.status.openvpn.fields.virtual_ipv6'),
    value: (row) => row.virtualIpv6,
    hidden: true,
    cellProps: { class: 'text-mono' },
  },
  {
    key: 'connected_since',
    title: t('vpn.status.openvpn.fields.connected_since'),
    value: (row) => row.connectedAt ?? row.connectedSince,
  },
  {
    key: 'sent',
    title: t('vpn.status.openvpn.fields.sent'),
    value: (row) => row.sent ?? -1,
  },
  {
    key: 'received',
    title: t('vpn.status.openvpn.fields.received'),
    value: (row) => row.received ?? -1,
  },
])
const table = useColumns(columns)

</script>

<template>
  <VpnPage
    page="status"
    :error="list.error"
    :retry="list.load"
  >
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('vpn.status.openvpn.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          :table="table"
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        >
          <SearchField v-model="search" />
          <label
            for="vpn-status-openvpn-type"
            class="d-sr-only"
            >{{ $t('vpn.status.openvpn.filter.label') }}</label
          >
          <OptionSelect
            id="vpn-status-openvpn-type"
            v-model="type"
            :options="typeOptions"
            small
          />
        </TableToolbar>
      </template>
      <DataTable
        :headers="table.headers"
        :items="rows"
        item-value="id"
        :caption="$t('vpn.status.openvpn.caption', { title: $t('vpn.status.title') })"
        :to="(row) => editPath(vpnPaths.statusOpenvpn, encodeURIComponent(row.id))"
        :loading="list.loading"
      >
        <template #item.name="{ item: row, to }">
          <StatusDot :status="row.status" />
          <RowLink :to="to">{{ row.name }}</RowLink>
        </template>
        <template #item.type="{ item: row }">
          {{ typeOf(row) }}
        </template>
        <template #item.connected_since="{ item: row }">
          {{ since(row) }}
        </template>
        <template #item.sent="{ item: row }">
          {{ bytes(row.sent) }}
        </template>
        <template #item.received="{ item: row }">
          {{ bytes(row.received) }}
        </template>
      </DataTable>
    </TableContainer>
  </VpnPage>
</template>
