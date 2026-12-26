<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import CopyableLabel from '@/features/app/components/CopyableLabel.vue'
import { addressContext } from '@/features/app/addressContext'
import IpAddressLabel from '@/features/app/components/IpAddressLabel.vue'
import RelativeTime from '@/features/app/components/RelativeTime.vue'
import InterfaceBadge from '@/features/app/components/interfaces/InterfaceBadge.vue'
import InterfaceMultiselect from '@/features/app/components/interfaces/InterfaceMultiselect.vue'
import { useNetworkInterfaceColors } from '@/features/app/components/interfaces/useNetworkInterfaceColors'
import DataTable from '@/features/app/components/table/DataTable.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useColumns, type DataColumn } from '@/features/app/components/table/useColumns'
import TabPage from '@/features/app/components/TabPage.vue'
import { useHostwatchHostsStore, type Host } from '../stores/hosts'
import { useHostwatchSettingsStore } from '../stores/settings'

/**
 * The hosts hostwatch discovered: unbounded, so sorted, paged, searched and
 * filtered by interface. Last seen first until sorted otherwise, as upstream.
 * The names of the hosts on the page are looked up in reverse DNS. The
 * interface filter offers the interfaces hostwatch listens on.
 */
const hosts = useHostwatchHostsStore()
const { list } = hosts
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
    key: 'interface',
    title: t('interfaces.hostwatch.hosts.columns.interface'),
    value: (row) => row.interfaceName,
  },
  {
    key: 'ip',
    title: t('interfaces.hostwatch.hosts.columns.ip'),
    rowHeader: true,
  },
  {
    key: 'hostname',
    title: t('interfaces.hostwatch.hosts.columns.hostname'),
    value: nameOf,
    // As upstream: the names come in after the rows.
    sortable: false,
  },
  {
    key: 'mac',
    title: t('interfaces.hostwatch.hosts.columns.mac'),
  },
  {
    key: 'organization',
    title: t('interfaces.hostwatch.hosts.columns.organization'),
  },
  {
    key: 'first_seen',
    title: t('interfaces.hostwatch.hosts.columns.first_seen'),
    value: (row) => row.firstSeen ?? 0,
    hidden: true,
  },
  {
    key: 'last_seen',
    title: t('interfaces.hostwatch.hosts.columns.last_seen'),
    value: (row) => row.lastSeen ?? 0,
  },
])
const table = useColumns(columns)

/** The rows of the page shown (`update:current-items`), as Vuetify's items. */
const shown = ref<{ raw: Host }[]>([])
/** The names of the hosts shown, as the page changes. */
watch(
  () => shown.value.map(({ raw }) => raw.ip),
  (addresses) => void hosts.lookUp(addresses),
  { immediate: true }
)
</script>

<template>
  <TabPage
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
        :headers="table.headers"
        :items="rows"
        @update:current-items="shown = $event"
        item-value="id"
        :caption="$t('interfaces.hostwatch.hosts.caption')"
        :loading="list.loading"
      >
        <template #item.interface="{ item: row }">
          <InterfaceBadge
            v-if="row.interfaceName"
            :name="row.interfaceName"
          />
        </template>
        <template #item.ip="{ item: row }">
          <IpAddressLabel
            :address="row.ip"
            :context="
              addressContext('address', {
                hostname: hosts.names.get(row.ip),
                mac: row.mac,
                vendor: row.organization,
                interfaceName: row.interfaceName,
              })
            "
          />
        </template>
        <template #item.hostname="{ item: row }">
          <v-spinner
            v-if="hosts.names.get(row.ip) === null"
            :aria-label="$t('interfaces.hostwatch.hosts.looking_up')"
          />
          <CopyableLabel v-else-if="nameOf(row)">{{ nameOf(row) }}</CopyableLabel>
        </template>
        <template #item.mac="{ item: row }">
          <CopyableLabel v-if="row.mac">{{ row.mac }}</CopyableLabel>
        </template>
        <template #item.first_seen="{ item: row }">
          <RelativeTime
            v-if="row.firstSeen !== null"
            :time="row.firstSeen"
          />
        </template>
        <template #item.last_seen="{ item: row }">
          <RelativeTime
            v-if="row.lastSeen !== null"
            :time="row.lastSeen"
          />
        </template>
      </DataTable>
    </TableContainer>
  </TabPage>
</template>
