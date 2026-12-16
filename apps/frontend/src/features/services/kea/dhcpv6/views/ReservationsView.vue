<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useTranslation } from 'i18next-vue'
import CsvImportExport from '@/features/app/components/CsvImportExport.vue'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import DataTable from '@/features/app/components/table/DataTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useColumns, type DataColumn } from '@/features/app/components/table/useColumns'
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
    key: 'ip',
    title: t('services.kea.dhcpv6.reservations.columns.ip'),
    rowHeader: true,
  },
  {
    key: 'hostname',
    title: t('services.kea.dhcpv6.reservations.columns.hostname'),
  },
  {
    key: 'prefix',
    title: t('services.kea.dhcpv6.reservations.columns.prefix'),
    hidden: true,
  },
  {
    key: 'subnet',
    title: t('services.kea.dhcpv6.reservations.columns.subnet'),
  },
  {
    key: 'duid',
    title: t('services.kea.dhcpv6.reservations.columns.duid'),
    cellProps: { class: 'text-break' },
  },
  {
    key: 'mac',
    title: t('services.kea.dhcpv6.reservations.columns.mac'),
    hidden: true,
  },
  {
    key: 'description',
    title: t('services.kea.dhcpv6.reservations.columns.description'),
  },
])
const table = useColumns(columns)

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
            class="d-sr-only"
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
        :headers="table.headers"
        :items="rows"
        item-value="id"
        :caption="$t('services.kea.dhcpv6.reservations.caption')"
        :to="(row) => editPath(servicesPaths.keaDhcpv6Reservations, row.id)"
        :loading="list.loading"
      >
        <template #item.ip="{ item: row, to }">
          <RowLink :to="to">{{ row.ip || row.prefix || '–' }}</RowLink>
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
