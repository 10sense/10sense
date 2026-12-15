<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import { BSpinner, BTd, BTh } from 'bootstrap-vue-next'
import SearchField from '@/features/app/components/form/SearchField.vue'
import CopyableLabel from '@/features/app/components/CopyableLabel.vue'
import RelativeTime from '@/features/app/components/RelativeTime.vue'
import InterfaceBadge from '@/features/app/components/interfaces/InterfaceBadge.vue'
import InterfaceMultiselect from '@/features/app/components/interfaces/InterfaceMultiselect.vue'
import { useNetworkInterfaceColors } from '@/features/app/components/interfaces/useNetworkInterfaceColors'
import DataTable from '@/features/app/components/table/LegacyDataTable.vue'
import EmptyState from '@/features/app/components/table/EmptyState.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useDataTable, type DataColumn } from '@/features/app/components/table/useDataTable'
import TabbedPage from '../../components/TabbedPage.vue'
import { useHostwatchHostsStore, type Host } from '../stores/hosts'
import { useHostwatchServiceStore } from '../stores/service'
import { useHostwatchSettingsStore } from '../stores/settings'

/**
 * The hosts hostwatch discovered: unbounded, so sorted, paged, searched and
 * filtered by interface. Last seen first until sorted otherwise, as upstream.
 * The names of the hosts on the page are looked up in reverse DNS. The
 * interface filter offers the interfaces hostwatch listens on.
 */
const hosts = useHostwatchHostsStore()
const { list } = hosts
const { control } = useHostwatchServiceStore()
const { t } = useTranslation()
const settings = useHostwatchSettingsStore()
onMounted(() => {
  void list.load()
  // The Settings tab may have them already, with edits of its own.
  if (settings.form.saved === null && !settings.form.loading) void settings.form.load()
})

const search = ref('')
const picked = ref<string[]>([])

/** Until the settings load, or if they don't, those of the hosts. */
const interfaces = computed(
  () =>
    settings.listening ??
    [...new Set(list.rows.map((row) => row.interfaceName).filter(Boolean))].sort()
)
useNetworkInterfaceColors(interfaces)

const nameOf = (host: Host) => hosts.names.get(host.ip) ?? ''
const needle = computed(() => search.value.trim().toLowerCase())
const rows = computed(() =>
  list.rows
    .filter(
      (row) =>
        (picked.value.length === 0 || picked.value.includes(row.interfaceName)) &&
        [row.ip, nameOf(row), row.mac, row.organization].some((text) =>
          text.toLowerCase().includes(needle.value)
        )
    )
    .sort((a, b) => (b.lastSeen ?? 0) - (a.lastSeen ?? 0))
)

const columns = computed((): DataColumn<Host>[] => [
  {
    id: 'interface',
    label: t('interfaces.hostwatch.hosts.columns.interface'),
    value: (row) => row.interfaceName,
  },
  {
    id: 'ip',
    label: t('interfaces.hostwatch.hosts.columns.ip'),
    value: (row) => row.ip,
    fixed: true,
  },
  {
    id: 'hostname',
    label: t('interfaces.hostwatch.hosts.columns.hostname'),
    value: nameOf,
    // As upstream: the names come in after the rows.
    unsortable: true,
  },
  {
    id: 'mac',
    label: t('interfaces.hostwatch.hosts.columns.mac'),
    value: (row) => row.mac,
  },
  {
    id: 'organization',
    label: t('interfaces.hostwatch.hosts.columns.organization'),
    value: (row) => row.organization,
  },
  {
    id: 'first_seen',
    label: t('interfaces.hostwatch.hosts.columns.first_seen'),
    value: (row) => row.firstSeen ?? 0,
    hidden: true,
  },
  {
    id: 'last_seen',
    label: t('interfaces.hostwatch.hosts.columns.last_seen'),
    value: (row) => row.lastSeen ?? 0,
  },
])
const table = useDataTable({ rows, columns, rowKey: (row) => row.id })

/** The names of the hosts shown, as the page changes. */
watch(
  () => table.rows.map((row) => row.ip),
  (addresses) => void hosts.lookUp(addresses),
  { immediate: true }
)

const filtered = computed(() => search.value !== '' || picked.value.length > 0)
</script>

<template>
  <TabbedPage
    page="hostwatch"
    :control="control"
    :error="list.error"
    :retry="list.load"
  >
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('interfaces.hostwatch.hosts.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          :table="table"
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        >
          <SearchField v-model="search" />
          <InterfaceMultiselect
            id="hostwatch-hosts-interfaces"
            v-model="picked"
            :options="interfaces"
            :placeholder="$t('interfaces.hostwatch.hosts.all_interfaces')"
            small
          />
        </TableToolbar>
      </template>
      <DataTable
        :table="table"
        :caption="$t('interfaces.hostwatch.hosts.caption')"
        :loading="list.loading"
      >
        <template #cell="{ id, row }">
          <BTd v-if="id === 'interface'">
            <InterfaceBadge
              v-if="row.interfaceName"
              :name="row.interfaceName"
            />
          </BTd>
          <BTh
            v-else-if="id === 'ip'"
            scope="row"
          >
            <CopyableLabel>{{ row.ip }}</CopyableLabel>
          </BTh>
          <BTd v-else-if="id === 'hostname'">
            <BSpinner
              v-if="hosts.names.get(row.ip) === null"
              small
              :label="$t('interfaces.hostwatch.hosts.looking_up')"
            />
            <CopyableLabel v-else-if="nameOf(row)">{{ nameOf(row) }}</CopyableLabel>
          </BTd>
          <BTd v-else-if="id === 'mac'">
            <CopyableLabel v-if="row.mac">{{ row.mac }}</CopyableLabel>
          </BTd>
          <BTd v-else-if="id === 'organization'">{{ row.organization }}</BTd>
          <BTd v-else-if="id === 'first_seen'">
            <RelativeTime
              v-if="row.firstSeen !== null"
              :time="row.firstSeen"
            />
          </BTd>
          <BTd v-else>
            <RelativeTime
              v-if="row.lastSeen !== null"
              :time="row.lastSeen"
            />
          </BTd>
        </template>
        <template #empty>
          <EmptyState
            v-if="filtered"
            :text="$t('services.common.no_matches')"
          />
        </template>
      </DataTable>
    </TableContainer>
  </TabbedPage>
</template>
