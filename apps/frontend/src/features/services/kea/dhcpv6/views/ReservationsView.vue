<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useTranslation } from 'i18next-vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import CsvImportExport from '@/features/app/components/CsvImportExport.vue'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import DataTable from '@/features/app/components/table/LegacyDataTable.vue'
import EmptyState from '@/features/app/components/table/EmptyState.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useDataTable, type DataColumn } from '@/features/app/components/table/useDataTable'
import ServicePage from '../../../components/ServicePage.vue'
import { createPath, editPath, servicesPaths } from '../../../paths'
import { useKeaServiceStore } from '../../stores/service'
import Dhcpv6Gate from '../components/Dhcpv6Gate.vue'
import { useKeaReservations6Store, type Reservation6 } from '../stores/reservations'

/**
 * Reservations: unbounded, so sorted, paged, searched and filtered by subnet.
 * `?search=` starts the search, as a lease's "Find reservation" does.
 */
const store = useKeaReservations6Store()
const { list } = store
const { apply, control } = useKeaServiceStore()
const { t } = useTranslation()
onMounted(() => void list.load())

const query = useRoute().query.search
const search = ref(typeof query === 'string' ? query : '')
const subnet = ref('')

const subnets = computed(() => [...new Set(list.rows.map((row) => row.subnet))].sort())
const subnetOptions = computed(() => [
  { value: '', label: t('services.kea.dhcpv6.reservations.all_subnets') },
  ...subnets.value.map((value) => ({ value, label: value })),
])

const needle = computed(() => search.value.trim().toLowerCase())
const rows = computed(() =>
  list.rows.filter(
    (row) =>
      (!subnet.value || row.subnet === subnet.value) &&
      [row.ip, row.prefix, row.hostname, row.duid, row.mac, row.description].some((text) =>
        text.toLowerCase().includes(needle.value)
      )
  )
)

const columns = computed((): DataColumn<Reservation6>[] => [
  {
    id: 'ip',
    label: t('services.kea.dhcpv6.reservations.columns.ip'),
    value: (row) => row.ip,
    fixed: true,
  },
  {
    id: 'hostname',
    label: t('services.kea.dhcpv6.reservations.columns.hostname'),
    value: (row) => row.hostname,
  },
  {
    id: 'prefix',
    label: t('services.kea.dhcpv6.reservations.columns.prefix'),
    value: (row) => row.prefix,
    hidden: true,
  },
  {
    id: 'subnet',
    label: t('services.kea.dhcpv6.reservations.columns.subnet'),
    value: (row) => row.subnet,
  },
  {
    id: 'duid',
    label: t('services.kea.dhcpv6.reservations.columns.duid'),
    value: (row) => row.duid,
  },
  {
    id: 'mac',
    label: t('services.kea.dhcpv6.reservations.columns.mac'),
    value: (row) => row.mac,
    hidden: true,
  },
  {
    id: 'description',
    label: t('services.kea.dhcpv6.reservations.columns.description'),
    value: (row) => row.description,
  },
])
const table = useDataTable({ rows, columns, rowKey: (row) => row.id })

const filtered = computed(() => search.value !== '' || subnet.value !== '')
</script>

<template>
  <ServicePage
    page="keaDhcpv6"
    :control="control"
    :error="list.error"
    :retry="list.load"
    :apply="apply"
  >
    <Dhcpv6Gate records />
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('services.kea.dhcpv6.reservations.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          :table="table"
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        >
          <SearchField v-model="search" />
          <label
            for="kea6-reservations-subnet"
            class="visually-hidden"
            >{{ $t('services.kea.dhcpv6.reservations.subnet_filter') }}</label
          >
          <OptionSelect
            id="kea6-reservations-subnet"
            v-model="subnet"
            :options="subnetOptions"
            small
          />
          <template #tools>
            <CsvImportExport
              :importer="store.importCsv"
              :exporter="store.exportCsv"
              :no-export="list.rows.length === 0"
            />
          </template>
        </TableToolbar>
      </template>
      <DataTable
        :table="table"
        :caption="$t('services.kea.dhcpv6.reservations.caption')"
        :to="(row) => editPath(servicesPaths.keaDhcpv6Reservations, row.id)"
        :loading="list.loading"
      >
        <template #cell="{ id, row, to }">
          <BTh
            v-if="id === 'ip'"
            scope="row"
          >
            <RowLink :to="to">{{ row.ip || row.prefix || '–' }}</RowLink>
          </BTh>
          <BTd v-else-if="id === 'hostname'">{{ row.hostname }}</BTd>
          <BTd v-else-if="id === 'prefix'">{{ row.prefix }}</BTd>
          <BTd v-else-if="id === 'subnet'">{{ row.subnet }}</BTd>
          <BTd
            v-else-if="id === 'duid'"
            class="text-break"
            >{{ row.duid }}</BTd
          >
          <BTd v-else-if="id === 'mac'">{{ row.mac }}</BTd>
          <BTd v-else>{{ row.description }}</BTd>
        </template>
        <template #empty>
          <EmptyState
            v-if="filtered"
            :text="$t('services.common.no_matches')"
          />
        </template>
      </DataTable>
      <template #add>
        <AddButton :to="createPath(servicesPaths.keaDhcpv6Reservations)">
          {{ $t('services.kea.dhcpv6.reservations.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </ServicePage>
</template>
