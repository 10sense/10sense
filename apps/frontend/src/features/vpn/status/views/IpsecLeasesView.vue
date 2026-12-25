<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useTranslation } from 'i18next-vue'
import { addressContext } from '@/features/app/addressContext'
import IpAddressLabel from '@/features/app/components/IpAddressLabel.vue'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import DataTable from '@/features/app/components/table/DataTable.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useColumns, type DataColumn } from '@/features/app/components/table/useColumns'
import { useMessage } from '@/lib/useMessage'
import TabPage from '@/features/app/components/TabPage.vue'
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
    key: 'address',
    title: t('vpn.status.ipsec_leases.fields.address'),
    rowHeader: true,
    cellProps: { class: 'text-mono font-weight-regular text-no-wrap' },
  },
  { key: 'pool', title: t('vpn.status.ipsec_leases.fields.pool') },
  { key: 'user', title: t('vpn.status.ipsec_leases.fields.user') },
  {
    key: 'status',
    title: t('vpn.status.ipsec_leases.fields.status'),
    value: (row) => render(row.status.label),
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
            class="d-sr-only"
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
        :headers="table.headers"
        :items="rows"
        item-value="id"
        :caption="$t('vpn.status.ipsec_leases.caption', { title: $t('vpn.status.title') })"
        :loading="list.loading"
      >
        <template #item.address="{ item: row }">
          <StatusDot :status="row.status" />
          <IpAddressLabel
            :address="row.address"
            :context="addressContext('vpn-peer', { identity: row.user })"
          />
        </template>
        <template #item.status="{ item: row }">
          {{ render(row.status.label) }}
        </template>
      </DataTable>
    </TableContainer>
  </TabPage>
</template>
