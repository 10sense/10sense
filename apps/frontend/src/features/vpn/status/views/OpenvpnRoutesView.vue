<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useTranslation } from 'i18next-vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import SearchField from '@/features/app/components/form/SearchField.vue'
import DataTable from '@/features/app/components/table/LegacyDataTable.vue'
import EmptyState from '@/features/app/components/table/EmptyState.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useDataTable, type DataColumn } from '@/features/app/components/table/useDataTable'
import { formatDateTime } from '@/lib/format'
import { useMessage } from '@/lib/useMessage'
import VpnPage from '../../components/VpnPage.vue'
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
    id: 'network',
    label: t('vpn.status.openvpn_routes.fields.network'),
    value: (row) => row.network,
    fixed: true,
  },
  {
    id: 'common_name',
    label: t('vpn.status.openvpn_routes.fields.common_name'),
    value: (row) => row.commonName,
  },
  {
    id: 'name',
    label: t('vpn.status.openvpn_routes.fields.name'),
    value: (row) => row.name,
  },
  { id: 'type', label: t('vpn.status.openvpn_routes.fields.type'), value: typeOf },
  {
    id: 'real_address',
    label: t('vpn.status.openvpn_routes.fields.real_address'),
    value: (row) => row.realAddress,
  },
  {
    id: 'last_referenced',
    label: t('vpn.status.openvpn_routes.fields.last_referenced'),
    value: (row) => row.lastReferencedAt ?? row.lastReferenced,
  },
])
const table = useDataTable({ rows, columns, rowKey: (row) => row.id })
</script>

<template>
  <VpnPage
    page="status"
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
        :table="table"
        :caption="$t('vpn.status.openvpn_routes.caption', { title: $t('vpn.status.title') })"
        :loading="list.loading"
      >
        <template #cell="{ id, row }">
          <BTh
            v-if="id === 'network'"
            scope="row"
            class="font-monospace fw-normal"
            >{{ row.network }}</BTh
          >
          <BTd v-else-if="id === 'common_name'">{{ row.commonName }}</BTd>
          <BTd v-else-if="id === 'name'">{{ row.name }}</BTd>
          <BTd v-else-if="id === 'type'">{{ typeOf(row) }}</BTd>
          <BTd
            v-else-if="id === 'real_address'"
            class="font-monospace"
            >{{ row.realAddress }}</BTd
          >
          <BTd v-else>{{ lastReferenced(row) }}</BTd>
        </template>
        <template #empty>
          <EmptyState
            v-if="search !== ''"
            :text="$t('vpn.status.no_matches')"
          />
        </template>
      </DataTable>
    </TableContainer>
  </VpnPage>
</template>
