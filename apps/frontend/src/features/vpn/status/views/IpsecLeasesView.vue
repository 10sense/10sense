<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useTranslation } from 'i18next-vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import DataTable from '@/features/app/components/table/LegacyDataTable.vue'
import EmptyState from '@/features/app/components/table/EmptyState.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useDataTable, type DataColumn } from '@/features/app/components/table/useDataTable'
import { useMessage } from '@/lib/useMessage'
import VpnPage from '../../components/VpnPage.vue'
import { useIpsecLeasesStore, type IpsecLease } from '../stores/ipsecLeases'

/** The addresses of IPsec's pools: sorted, paged, searched and filtered by pool. */
const { list } = useIpsecLeasesStore()
const { t } = useTranslation()
const { render } = useMessage()
onMounted(() => void list.load())

const search = ref('')
const pool = ref('')

const poolOptions = computed(() => [
  {
    value: '',
    label: t('vpn.status.filter_all', { label: t('vpn.status.ipsec_leases.filter.label') }),
  },
  ...[...new Set(list.rows.map((row) => row.pool))]
    .sort()
    .map((value) => ({ value, label: value })),
])

const needle = computed(() => search.value.trim().toLowerCase())
const rows = computed(() =>
  list.rows.filter(
    (row) =>
      (pool.value === '' || row.pool === pool.value) &&
      [row.address, row.user].join(' ').toLowerCase().includes(needle.value)
  )
)

const columns = computed((): DataColumn<IpsecLease>[] => [
  {
    id: 'address',
    label: t('vpn.status.ipsec_leases.fields.address'),
    value: (row) => row.address,
    fixed: true,
  },
  { id: 'pool', label: t('vpn.status.ipsec_leases.fields.pool'), value: (row) => row.pool },
  { id: 'user', label: t('vpn.status.ipsec_leases.fields.user'), value: (row) => row.user },
  {
    id: 'status',
    label: t('vpn.status.ipsec_leases.fields.status'),
    value: (row) => render(row.status.label),
  },
])
const table = useDataTable({ rows, columns, rowKey: (row) => row.id })

const filtered = computed(() => search.value !== '' || pool.value !== '')
</script>

<template>
  <VpnPage
    page="status"
    :error="list.error"
    :retry="list.load"
  >
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('vpn.status.ipsec_leases.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          :table="table"
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        >
          <SearchField v-model="search" />
          <label
            for="vpn-status-ipsec-leases-pool"
            class="visually-hidden"
            >{{ $t('vpn.status.ipsec_leases.filter.label') }}</label
          >
          <OptionSelect
            id="vpn-status-ipsec-leases-pool"
            v-model="pool"
            :options="poolOptions"
            small
          />
        </TableToolbar>
      </template>
      <DataTable
        :table="table"
        :caption="$t('vpn.status.ipsec_leases.caption', { title: $t('vpn.status.title') })"
        :loading="list.loading"
      >
        <template #cell="{ id, row }">
          <BTh
            v-if="id === 'address'"
            scope="row"
            class="font-monospace fw-normal text-nowrap"
          >
            <StatusDot :status="row.status" />
            {{ row.address }}
          </BTh>
          <BTd v-else-if="id === 'pool'">{{ row.pool }}</BTd>
          <BTd v-else-if="id === 'user'">{{ row.user }}</BTd>
          <BTd v-else>{{ render(row.status.label) }}</BTd>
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
