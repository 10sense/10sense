<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useTranslation } from 'i18next-vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import DataTable from '@/features/app/components/table/LegacyDataTable.vue'
import EmptyState from '@/features/app/components/table/EmptyState.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useDataTable, type DataColumn } from '@/features/app/components/table/useDataTable'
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
    id: 'name',
    label: t('vpn.status.openvpn.fields.name'),
    value: (row) => row.name,
    fixed: true,
  },
  { id: 'type', label: t('vpn.status.openvpn.fields.type'), value: typeOf },
  {
    id: 'common_name',
    label: t('vpn.status.openvpn.fields.common_name'),
    value: (row) => row.commonName,
  },
  {
    id: 'username',
    label: t('vpn.status.openvpn.fields.username'),
    value: (row) => row.username,
    hidden: true,
  },
  {
    id: 'real_address',
    label: t('vpn.status.openvpn.fields.real_address'),
    value: (row) => row.realAddress,
  },
  {
    id: 'virtual_address',
    label: t('vpn.status.openvpn.fields.virtual_address'),
    value: (row) => row.virtualAddress,
  },
  {
    id: 'virtual_ipv6',
    label: t('vpn.status.openvpn.fields.virtual_ipv6'),
    value: (row) => row.virtualIpv6,
    hidden: true,
  },
  {
    id: 'connected_since',
    label: t('vpn.status.openvpn.fields.connected_since'),
    value: (row) => row.connectedAt ?? row.connectedSince,
  },
  {
    id: 'sent',
    label: t('vpn.status.openvpn.fields.sent'),
    value: (row) => row.sent ?? -1,
  },
  {
    id: 'received',
    label: t('vpn.status.openvpn.fields.received'),
    value: (row) => row.received ?? -1,
  },
])
const table = useDataTable({ rows, columns, rowKey: (row) => row.id })

const filtered = computed(() => search.value !== '' || type.value !== '')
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
            class="visually-hidden"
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
        :table="table"
        :caption="$t('vpn.status.openvpn.caption', { title: $t('vpn.status.title') })"
        :to="(row) => editPath(vpnPaths.statusOpenvpn, encodeURIComponent(row.id))"
        :loading="list.loading"
      >
        <template #cell="{ id, row, to }">
          <BTh
            v-if="id === 'name'"
            scope="row"
            class="text-nowrap"
          >
            <StatusDot :status="row.status" />
            <RowLink :to="to">{{ row.name }}</RowLink>
          </BTh>
          <BTd v-else-if="id === 'type'">{{ typeOf(row) }}</BTd>
          <BTd v-else-if="id === 'common_name'">{{ row.commonName }}</BTd>
          <BTd v-else-if="id === 'username'">{{ row.username }}</BTd>
          <BTd
            v-else-if="id === 'real_address'"
            class="font-monospace"
            >{{ row.realAddress }}</BTd
          >
          <BTd
            v-else-if="id === 'virtual_address'"
            class="font-monospace"
            >{{ row.virtualAddress }}</BTd
          >
          <BTd
            v-else-if="id === 'virtual_ipv6'"
            class="font-monospace"
            >{{ row.virtualIpv6 }}</BTd
          >
          <BTd v-else-if="id === 'connected_since'">{{ since(row) }}</BTd>
          <BTd v-else-if="id === 'sent'">{{ bytes(row.sent) }}</BTd>
          <BTd v-else>{{ bytes(row.received) }}</BTd>
        </template>
        <template #empty>
          <EmptyState
            v-if="filtered"
            :text="$t('vpn.status.no_matches')"
          />
        </template>
      </DataTable>
    </TableContainer>
  </VpnPage>
</template>
