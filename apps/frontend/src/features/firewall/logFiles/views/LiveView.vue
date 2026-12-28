<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter, type LocationQueryValue } from 'vue-router'
import { useTranslation } from 'i18next-vue'
import { mdiAutorenew, mdiDns, mdiMenuDown } from '@mdi/js'
import TabPage from '@/features/app/components/TabPage.vue'
import HelpTip from '@/features/app/components/form/HelpTip.vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import DataTable from '@/features/app/components/table/DataTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useColumns, type DataColumn } from '@/features/app/components/table/useColumns'
import { useBackgroundPoll } from '@/features/app/composables/useBackgroundPoll'
import { formatDateTime, formatNumber } from '@/lib/format'
import DirectionIcon from '../../components/DirectionIcon.vue'
import { editPath, firewallPaths } from '../../paths'
import LiveFilters from '../components/LiveFilters.vue'
import LiveTemplates from '../components/LiveTemplates.vue'
import {
  actionColor,
  actionRowColor,
  entryFields,
  filterText,
  hostPort,
  lookupCandidates,
  parseFilter,
  shows,
  type LiveEntry,
  type LiveFilter,
} from '../liveFilter'
import { historySizes, useLiveLogStore, type HistorySize } from '../stores/liveLog'

/**
 * Upstream's Firewall › Log Files › Live View: the filter log as it grows,
 * newest first, polled while the page is in view and Auto-refresh is on. The
 * filters are in the URL (`?filter=src~10.0.0&any=1`), so a view of the log
 * can be shared; a row opens its entry in the drawer.
 */
const store = useLiveLogStore()
const route = useRoute()
const router = useRouter()
const { t } = useTranslation()

onMounted(() => {
  if (store.interfaces.data === null) void store.interfaces.load()
})

const list = (value: LocationQueryValue | LocationQueryValue[] | undefined) =>
  (Array.isArray(value) ? value : [value]).filter((v): v is string => typeof v === 'string')
const filters = computed<LiveFilter[]>({
  get: () => list(route.query.filter).flatMap((text) => parseFilter(text) ?? []),
  set: (value) => void router.replace({ query: { ...route.query, filter: value.map(filterText) } }),
})
const any = computed<boolean>({
  get: () => route.query.any === '1',
  set: (value) => void router.replace({ query: { ...route.query, any: value ? '1' : undefined } }),
})
/** A template's filters: in one replace, as a second would start from the old query. */
function applyTemplate(value: LiveFilter[], matchAny: boolean) {
  void router.replace({
    query: { ...route.query, filter: value.map(filterText), any: matchAny ? '1' : undefined },
  })
}
const search = ref('')
const lookup = ref(false)

const interfaces = computed(() => store.interfaces.data ?? {})
const names = computed(() => (lookup.value ? store.hosts.names : null))

/** The entries shown: those the search and the filters let through. */
const rows = computed(() =>
  store.entries.filter((entry) =>
    shows(entryFields(entry, names.value), filters.value, any.value, search.value)
  )
)

// Names for the addresses of the newest rows that could show, each looked up
// once: not only those shown, or a filter on a name would never pass any.
const LOOKUP_ROWS = 200
const candidates = computed(() =>
  lookup.value
    ? lookupCandidates(store.entries, filters.value, any.value).slice(0, LOOKUP_ROWS)
    : []
)
const lookUpHosts = () =>
  void store.hosts.lookUp(
    candidates.value.flatMap(({ fields }) => [fields.src ?? '', fields.dst ?? ''])
  )
watch(candidates, lookUpHosts)

/** One round of Auto-refresh, and the Refresh button. */
function refresh() {
  // Also when nothing new comes: a lookup that failed a while ago is due again.
  lookUpHosts()
  return store.poll()
}

// Upstream polls every second; every two still reads as live, at half the load.
// The first poll loads the log, as the page opens with Auto-refresh on.
const autoRefresh = ref(true)
useBackgroundPoll(refresh, 2000, { enabled: autoRefresh })

/** An address as shown: its host name with the lookup on, once there is one. */
const address = (entry: LiveEntry, side: 'src' | 'dst') => {
  const name = names.value?.get(entry.fields[side] ?? '')
  return hostPort(entry, side, name || undefined)
}

const columns = computed((): DataColumn<LiveEntry>[] => [
  {
    key: 'interface',
    title: t('firewall.log_files.live.columns.interface'),
    value: (row) => interfaces.value[row.fields.interface ?? ''] ?? row.fields.interface ?? '',
    sortable: false,
  },
  {
    key: 'dir',
    title: t('firewall.log_files.live.columns.dir'),
    value: (row) => row.fields.dir ?? '',
    sortable: false,
  },
  {
    key: 'time',
    title: t('firewall.log_files.live.columns.time'),
    value: (row) =>
      Number.isNaN(row.time) ? (row.fields.__timestamp__ ?? '') : formatDateTime(row.time),
    rowHeader: true,
    sortable: false,
    cellProps: { class: 'font-weight-regular text-no-wrap' },
  },
  {
    key: 'protoname',
    title: t('firewall.log_files.live.columns.protoname'),
    value: (row) => (row.fields.protoname ?? '').toUpperCase(),
    sortable: false,
  },
  {
    key: 'src',
    title: t('firewall.log_files.live.columns.src'),
    value: (row) => address(row, 'src'),
    sortable: false,
    cellProps: { class: 'text-mono text-no-wrap' },
  },
  {
    key: 'dst',
    title: t('firewall.log_files.live.columns.dst'),
    value: (row) => address(row, 'dst'),
    sortable: false,
    cellProps: { class: 'text-mono text-no-wrap' },
  },
  {
    key: 'action',
    title: t('firewall.log_files.live.columns.action'),
    value: (row) => row.fields.action ?? '',
    sortable: false,
  },
  {
    key: 'label',
    title: t('firewall.log_files.live.columns.label'),
    value: (row) => row.fields.label ?? '',
    sortable: false,
  },
])
const table = useColumns(columns)

/** Each row tinted by its action, as upstream's: passed, translated (NAT), blocked. */
const rowClass = (row: LiveEntry) => {
  const color = actionRowColor(row.fields.action)
  return color ? `row-${color}` : ''
}

const empty = computed(() => (store.loaded ? store.entries.length === 0 : null))
const to = (row: LiveEntry) => ({
  path: editPath(firewallPaths.logFilesLive, row.id),
  query: route.query,
})
</script>

<template>
  <TabPage>
    <LiveFilters
      v-model:filters="filters"
      v-model:any="any"
      :interfaces="interfaces"
      :interfaces-error="store.interfaces.error"
    >
      <template #end>
        <LiveTemplates
          :filters="filters"
          :any="any"
          @apply="applyTemplate"
        />
      </template>
    </LiveFilters>
    <TableContainer
      :error="store.error"
      :empty="empty"
    >
      <template #empty>{{ $t('firewall.log_files.live.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          :table="table"
          refreshable
          :loading="store.loading"
          @refresh="refresh"
        >
          <SearchField v-model="search" />
          <!-- The toggles, centred in the space between search and tools. -->
          <div class="d-flex flex-grow-1 flex-wrap justify-center align-center ga-4">
            <!-- Auto-refresh as a split button: the toggle, and a menu of how much
                 of the log it keeps, which only matters while it refreshes. -->
            <v-btn-group
              divided
              variant="text"
            >
              <v-btn
                id="firewall-live-auto-refresh"
                :prepend-icon="mdiAutorenew"
                :active="autoRefresh"
                :aria-pressed="autoRefresh ? 'true' : 'false'"
                @click="autoRefresh = !autoRefresh"
              >
                {{ $t('firewall.log_files.live.auto_refresh') }}
              </v-btn>
              <v-menu
                location="bottom end"
                :close-on-content-click="false"
                :disabled="!autoRefresh"
              >
                <template #activator="{ props: activator }">
                  <!-- A plain button, not an icon one, so both halves share shape
                       and highlight; no minimum width, just the arrow. -->
                  <v-btn
                    v-bind="{ ...activator, 'aria-haspopup': 'dialog' }"
                    :active="autoRefresh"
                    :disabled="!autoRefresh"
                    :aria-label="$t('firewall.log_files.live.refresh_options')"
                    :title="$t('firewall.log_files.live.refresh_options')"
                    min-width="0"
                    class="px-1"
                  >
                    <v-icon :icon="mdiMenuDown" />
                  </v-btn>
                </template>
                <v-card
                  role="dialog"
                  :aria-label="$t('firewall.log_files.live.refresh_options')"
                  class="pa-3"
                >
                  <v-radio-group
                    :model-value="store.historySize"
                    :label="$t('firewall.log_files.live.history')"
                    density="comfortable"
                    hide-details
                    @update:model-value="(size) => store.setHistorySize(size as HistorySize)"
                  >
                    <v-radio
                      v-for="size in historySizes"
                      :key="size"
                      :value="size"
                      :label="
                        $t('firewall.log_files.live.history_size', { size: formatNumber(size) })
                      "
                    />
                  </v-radio-group>
                </v-card>
              </v-menu>
            </v-btn-group>
            <div class="d-flex align-center ga-1">
              <v-btn
                id="firewall-live-lookup"
                :prepend-icon="mdiDns"
                :active="lookup"
                :loading="lookup && store.hosts.busy"
                :aria-pressed="lookup ? 'true' : 'false'"
                aria-describedby="firewall-live-lookup-help"
                variant="text"
                @click="lookup = !lookup"
              >
                {{ $t('firewall.log_files.live.lookup') }}
              </v-btn>
              <HelpTip
                id="firewall-live-lookup-help"
                :label="$t('firewall.log_files.live.lookup')"
                :text="$t('firewall.log_files.live.lookup_help')"
              />
            </div>
          </div>
        </TableToolbar>
      </template>
      <DataTable
        :headers="table.headers"
        :items="rows"
        item-value="id"
        :caption="$t('firewall.log_files.live.caption')"
        :to="to"
        :row-class="rowClass"
        :loading="store.loading && !store.loaded"
      >
        <template #item.time="{ value, to: link }">
          <RowLink :to="link">{{ value }}</RowLink>
        </template>
        <template #item.dir="{ item: row }">
          <DirectionIcon :dir="row.fields.dir ?? ''" />
        </template>
        <template #item.action="{ item: row }">
          <v-status-chip :color="actionColor(row.fields.action)">{{
            row.fields.action
          }}</v-status-chip>
        </template>
      </DataTable>
    </TableContainer>
  </TabPage>
</template>
