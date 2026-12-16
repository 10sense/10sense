<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useTranslation } from 'i18next-vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import DataTable from '@/features/app/components/table/DataTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useColumns, type DataColumn } from '@/features/app/components/table/useColumns'
import { formatBytes, formatDateTime } from '@/lib/format'
import ServicePage from '../../components/ServicePage.vue'
import { editPath, servicesPaths } from '../../paths'
import CaptivePortalGate from '../components/CaptivePortalGate.vue'
import ZoneFilter from '../components/ZoneFilter.vue'
import { useCaptivePortalServiceStore } from '../stores/service'
import { useCaptivePortalSessionsStore, type Session } from '../stores/sessions'
import { useCaptivePortalZonesStore } from '../stores/zones'

/** The clients logged in: unbounded, so sorted, paged, searched and filtered by zone. */
const { list } = useCaptivePortalSessionsStore()
const zones = useCaptivePortalZonesStore()
const { control } = useCaptivePortalServiceStore()
const { t } = useTranslation()
onMounted(() => void list.load())

const search = ref('')
const picked = ref<string[]>([])

const zoneOf = (session: Session) => zones.names.get(session.zoneid) ?? session.zoneid
const zoneOptions = computed(() =>
  zones.list.rows
    .map((zone) => ({ value: zone.zoneid, label: zone.description }))
    .sort((a, b) => a.label.localeCompare(b.label))
)

const needle = computed(() => search.value.trim().toLowerCase())
const rows = computed(() =>
  list.rows.filter(
    (row) =>
      (picked.value.length === 0 || picked.value.includes(row.zoneid)) &&
      [row.user, row.ip, ...row.ips, row.mac].some((text) =>
        text.toLowerCase().includes(needle.value)
      )
  )
)

const columns = computed((): DataColumn<Session>[] => [
  {
    key: 'user',
    title: t('services.captive_portal.sessions.columns.user'),
    value: (row) => row.user || row.ip,
    rowHeader: true,
  },
  { key: 'ip', title: t('services.captive_portal.sessions.columns.ip') },
  { key: 'mac', title: t('services.captive_portal.sessions.columns.mac') },
  { key: 'zone', title: t('services.captive_portal.sessions.columns.zone'), value: zoneOf },
  {
    key: 'since',
    title: t('services.captive_portal.sessions.columns.since'),
  },
  {
    key: 'bytes_in',
    title: t('services.captive_portal.sessions.columns.bytes_in'),
    value: (row) => row.bytesIn,
    hidden: true,
  },
  {
    key: 'bytes_out',
    title: t('services.captive_portal.sessions.columns.bytes_out'),
    value: (row) => row.bytesOut,
    hidden: true,
  },
  {
    key: 'last_accessed',
    title: t('services.captive_portal.sessions.columns.last_accessed'),
    value: (row) => row.lastAccessed,
    hidden: true,
  },
  {
    key: 'session',
    title: t('services.captive_portal.sessions.columns.session'),
    value: (row) => row.id,
    hidden: true,
  },
])
const table = useColumns(columns)

</script>

<template>
  <ServicePage
    page="captivePortal"
    :control="control"
    :error="list.error"
    :retry="list.load"
  >
    <CaptivePortalGate />
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('services.captive_portal.sessions.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          :table="table"
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        >
          <SearchField v-model="search" />
          <label
            for="captive-portal-sessions-zones"
            class="d-sr-only"
            >{{ $t('services.captive_portal.sessions.zone_filter') }}</label
          >
          <ZoneFilter
            id="captive-portal-sessions-zones"
            v-model="picked"
            :options="zoneOptions"
          />
        </TableToolbar>
      </template>
      <DataTable
        :headers="table.headers"
        :items="rows"
        item-value="id"
        :caption="$t('services.captive_portal.sessions.caption')"
        :to="(row) => editPath(servicesPaths.captivePortalSessions, row.id)"
        :loading="list.loading"
      >
        <template #item.user="{ item: row, to }">
          <RowLink :to="to">{{ row.user || row.ip }}</RowLink>
        </template>
        <template #item.zone="{ item: row }">
          {{ zoneOf(row) }}
        </template>
        <template #item.since="{ item: row }">
          {{ formatDateTime(row.since) }}
        </template>
        <template #item.bytes_in="{ item: row }">
          {{ formatBytes(row.bytesIn) }}
        </template>
        <template #item.bytes_out="{ item: row }">
          {{ formatBytes(row.bytesOut) }}
        </template>
        <template #item.last_accessed="{ item: row }">
          {{ formatDateTime(row.lastAccessed) }}
        </template>
      </DataTable>
    </TableContainer>
  </ServicePage>
</template>
