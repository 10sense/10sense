<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useTranslation } from 'i18next-vue'
import { addressContext } from '@/features/app/addressContext'
import IpAddressLabel from '@/features/app/components/IpAddressLabel.vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import DataTable from '@/features/app/components/table/DataTable.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useColumns, type DataColumn } from '@/features/app/components/table/useColumns'
import { formatDateTime } from '@/lib/format'
import { useMessage } from '@/lib/useMessage'
import TabPage from '@/features/app/components/TabPage.vue'
import { useOpenvpnRoutesStore, type OpenvpnRoute } from '../stores/openvpnRoutes'

/** The networks OpenVPN's servers route to their clients: sorted, paged and searched. */
const { list } = useOpenvpnRoutesStore()
const { t } = useTranslation()
const { render } = useMessage()
onMounted(() => void list.load())

const search = ref('')
const typeOf = (route: OpenvpnRoute) => render(route.type)
const lastReferenced = (route: OpenvpnRoute) =>
  route.lastReferencedAt === null ? route.lastReferenced : formatDateTime(route.lastReferencedAt)

const needle = computed(() => search.value.trim().toLowerCase())
const rows = computed(() =>
  list.rows.filter((row) =>
    [row.network, row.commonName, row.name, row.realAddress]
      .join(' ')
      .toLowerCase()
      .includes(needle.value)
  )
)

const columns = computed((): DataColumn<OpenvpnRoute>[] => [
  {
    key: 'network',
    title: t('vpn.status.openvpn_routes.fields.network'),
    rowHeader: true,
    cellProps: { class: 'font-weight-regular' },
  },
  {
    key: 'common_name',
    title: t('vpn.status.openvpn_routes.fields.common_name'),
    value: (row) => row.commonName,
  },
  {
    key: 'name',
    title: t('vpn.status.openvpn_routes.fields.name'),
  },
  { key: 'type', title: t('vpn.status.openvpn_routes.fields.type'), value: typeOf },
  {
    key: 'real_address',
    title: t('vpn.status.openvpn_routes.fields.real_address'),
    value: (row) => row.realAddress,
  },
  {
    key: 'last_referenced',
    title: t('vpn.status.openvpn_routes.fields.last_referenced'),
    value: (row) => row.lastReferencedAt ?? row.lastReferenced,
  },
])
const table = useColumns(columns)
</script>

<template>
  <TabPage
    :error="list.error"
    :retry="list.load"
  >
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('vpn.status.openvpn_routes.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          :table="table"
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        >
          <SearchField v-model="search" />
        </TableToolbar>
      </template>
      <DataTable
        :headers="table.headers"
        :items="rows"
        item-value="id"
        :caption="$t('vpn.status.openvpn_routes.caption', { title: $t('vpn.status.title') })"
        :loading="list.loading"
      >
        <template #item.network="{ item: row }">
          <IpAddressLabel
            :address="row.network"
            :context="
              addressContext('vpn-peer', { identity: row.commonName, description: row.name })
            "
          />
        </template>
        <template #item.real_address="{ item: row }">
          <IpAddressLabel
            v-if="row.realAddress"
            :address="row.realAddress"
            :context="
              addressContext('vpn-peer', { identity: row.commonName, description: row.name })
            "
          />
        </template>
        <template #item.type="{ item: row }">
          {{ typeOf(row) }}
        </template>
        <template #item.last_referenced="{ item: row }">
          {{ lastReferenced(row) }}
        </template>
      </DataTable>
    </TableContainer>
  </TabPage>
</template>
