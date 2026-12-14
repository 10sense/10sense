<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useTranslation } from 'i18next-vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import CsvImportExport from '@/features/app/components/CsvImportExport.vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import DataTable from '@/features/app/components/table/DataTable.vue'
import EmptyState from '@/features/app/components/table/EmptyState.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useDataTable, type DataColumn } from '@/features/app/components/table/useDataTable'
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
  {
    id: 'host',
    label: t('services.dnsmasq.hosts.columns.host'),
    value: (row) => row.host,
    fixed: true,
  },
  {
    id: 'domain',
    label: t('services.dnsmasq.hosts.columns.domain'),
    value: (row) => row.domain,
  },
  {
    id: 'ip',
    label: t('services.dnsmasq.hosts.columns.ip'),
    value: (row) => row.ips.join(', '),
  },
  {
    id: 'mac',
    label: t('services.dnsmasq.hosts.columns.mac'),
    value: (row) => row.macs.join(', '),
  },
  {
    id: 'description',
    label: t('services.dnsmasq.hosts.columns.description'),
    value: (row) => row.description,
  },
  {
    id: 'tag',
    label: t('services.dnsmasq.hosts.columns.tag'),
    value: (row) => row.tag,
    hidden: true,
  },
])
const table = useDataTable({ rows, columns, rowKey: (row) => row.id })

const filtered = computed(() => search.value !== '' || tags.value.length > 0)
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
        :table="table"
        :caption="$t('services.dnsmasq.hosts.caption')"
        :to="(row) => editPath(servicesPaths.dnsmasqHosts, row.id)"
        :loading="list.loading"
      >
        <template #cell="{ id, row, to }">
          <BTh
            v-if="id === 'host'"
            scope="row"
          >
            <RowLink :to="to">{{ row.host || '–' }}</RowLink>
          </BTh>
          <BTd v-else-if="id === 'domain'">{{ row.domain }}</BTd>
          <BTd v-else-if="id === 'ip'">{{ formatList(row.ips) }}</BTd>
          <BTd v-else-if="id === 'mac'">{{ formatList(row.macs) }}</BTd>
          <BTd v-else-if="id === 'description'">{{ row.description }}</BTd>
          <BTd v-else>{{ row.tag }}</BTd>
        </template>
        <template #empty>
          <EmptyState
            v-if="filtered"
            :text="$t('services.common.no_matches')"
          />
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
