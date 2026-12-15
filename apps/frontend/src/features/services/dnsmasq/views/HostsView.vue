<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useTranslation } from 'i18next-vue'
import CsvImportExport from '@/features/app/components/CsvImportExport.vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import DataTable from '@/features/app/components/table/DataTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useColumns, type DataColumn } from '@/features/app/components/table/useColumns'
import { formatList } from '@/lib/format'
import ServicePage from '../../components/ServicePage.vue'
import { createPath, editPath, servicesPaths } from '../../paths'
import DnsmasqGate from '../components/DnsmasqGate.vue'
import TagFilter from '../components/TagFilter.vue'
import { useDnsmasqHostsStore, type Host } from '../stores/hosts'
import { useDnsmasqServiceStore } from '../stores/service'

/**
 * Hosts: unbounded, so sorted, paged, searched and filtered by tag. `?search=`
 * starts the search, as a lease's "Find reservation" does.
 */
const store = useDnsmasqHostsStore()
const { list } = store
const { apply, control } = useDnsmasqServiceStore()
const { t } = useTranslation()
onMounted(() => void list.load())

const query = useRoute().query.search
const search = ref(typeof query === 'string' ? query : '')
const tags = ref<string[]>([])

const needle = computed(() => search.value.trim().toLowerCase())
const rows = computed(() =>
  list.rows.filter(
    (row) =>
      (tags.value.length === 0 || row.filterKeys.some((key) => tags.value.includes(key))) &&
      [row.fqdn, ...row.ips, ...row.macs, row.clientId, row.description].some((text) =>
        text.toLowerCase().includes(needle.value)
      )
  )
)

const columns = computed((): DataColumn<Host>[] => [
  { key: 'host', title: t('services.dnsmasq.hosts.columns.host'), rowHeader: true },
  { key: 'domain', title: t('services.dnsmasq.hosts.columns.domain') },
  {
    key: 'ip',
    title: t('services.dnsmasq.hosts.columns.ip'),
    value: (row) => formatList(row.ips),
  },
  {
    key: 'mac',
    title: t('services.dnsmasq.hosts.columns.mac'),
    value: (row) => formatList(row.macs),
  },
  { key: 'description', title: t('services.dnsmasq.hosts.columns.description') },
  { key: 'tag', title: t('services.dnsmasq.hosts.columns.tag'), hidden: true },
])
const table = useColumns(columns)
</script>

<template>
  <ServicePage
    page="dnsmasq"
    :control="control"
    :error="list.error"
    :retry="list.load"
    :apply="apply"
  >
    <DnsmasqGate />
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('services.dnsmasq.hosts.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          :table="table"
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        >
          <SearchField v-model="search" />
          <label
            for="dnsmasq-hosts-tags"
            class="visually-hidden"
            >{{ $t('services.dnsmasq.filter.label') }}</label
          >
          <TagFilter
            id="dnsmasq-hosts-tags"
            v-model="tags"
            no-interfaces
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
        :caption="$t('services.dnsmasq.hosts.caption')"
        :to="(row) => editPath(servicesPaths.dnsmasqHosts, row.id)"
        :loading="list.loading"
      >
        <template #item.host="{ item, to }">
          <RowLink :to="to">{{ item.host || '–' }}</RowLink>
        </template>
      </DataTable>
      <template #add>
        <AddButton :to="createPath(servicesPaths.dnsmasqHosts)">
          {{ $t('services.dnsmasq.hosts.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </ServicePage>
</template>
