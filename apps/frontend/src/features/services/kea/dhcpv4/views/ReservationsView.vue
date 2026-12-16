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
import Dhcpv4Gate from '../components/Dhcpv4Gate.vue'
import { useKeaReservations4Store, type Reservation4 } from '../stores/reservations'

/**
 * Reservations: unbounded, so sorted, paged, searched and filtered by subnet.
 * `?search=` starts the search, as a lease's "Find reservation" does.
 */
const store = useKeaReservations4Store()
const { list } = store
const { apply, control } = useKeaServiceStore()
const { t } = useTranslation()
onMounted(() => void list.load())

const query = useRoute().query.search
const search = ref(typeof query === 'string' ? query : '')
const subnet = ref('')

const subnets = computed(() => [...new Set(list.rows.map((row) => row.subnet))].sort())
const subnetOptions = computed(() => [
  { value: '', label: t('services.kea.dhcpv4.reservations.all_subnets') },
  ...subnets.value.map((value) => ({ value, label: value })),
])

const needle = computed(() => search.value.trim().toLowerCase())
const rows = computed(() =>
  list.rows.filter(
    (row) =>
      (!subnet.value || row.subnet === subnet.value) &&
      [row.ip, row.hostname, row.mac, row.clientId, row.description].some((text) =>
        text.toLowerCase().includes(needle.value)
      )
  )
)

const columns = computed((): DataColumn<Reservation4>[] => [
  {
    key: 'ip',
    title: t('services.kea.dhcpv4.reservations.columns.ip'),
    rowHeader: true,
  },
  {
    key: 'hostname',
    title: t('services.kea.dhcpv4.reservations.columns.hostname'),
  },
  {
    key: 'mac',
    title: t('services.kea.dhcpv4.reservations.columns.mac'),
  },
  {
    key: 'client_id',
    title: t('services.kea.dhcpv4.reservations.columns.client_id'),
    value: (row) => row.clientId,
    hidden: true,
  },
  {
    key: 'subnet',
    title: t('services.kea.dhcpv4.reservations.columns.subnet'),
  },
  {
    key: 'description',
    title: t('services.kea.dhcpv4.reservations.columns.description'),
  },
])
const table = useColumns(columns)

</script>

<template>
  <ServicePage
    page="keaDhcpv4"
    :control="control"
    :error="list.error"
    :retry="list.load"
    :apply="apply"
  >
    <Dhcpv4Gate records />
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('services.kea.dhcpv4.reservations.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          :table="table"
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        >
          <SearchField v-model="search" />
          <label
            for="kea4-reservations-subnet"
            class="d-sr-only"
            >{{ $t('services.kea.dhcpv4.reservations.subnet_filter') }}</label
          >
          <OptionSelect
            id="kea4-reservations-subnet"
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
        :caption="$t('services.kea.dhcpv4.reservations.caption')"
        :to="(row) => editPath(servicesPaths.keaDhcpv4Reservations, row.id)"
        :loading="list.loading"
      >
        <template #item.ip="{ item: row, to }">
          <RowLink :to="to">{{ row.ip || '–' }}</RowLink>
        </template>
      </DataTable>
      <template #add>
        <AddButton :to="createPath(servicesPaths.keaDhcpv4Reservations)">
          {{ $t('services.kea.dhcpv4.reservations.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </ServicePage>
</template>
