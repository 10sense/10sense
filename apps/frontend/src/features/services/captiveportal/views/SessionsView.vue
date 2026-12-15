<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useTranslation } from 'i18next-vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import SearchField from '@/features/app/components/form/SearchField.vue'
import DataTable from '@/features/app/components/table/LegacyDataTable.vue'
import EmptyState from '@/features/app/components/table/EmptyState.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useDataTable, type DataColumn } from '@/features/app/components/table/useDataTable'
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
    id: 'user',
    label: t('services.captive_portal.sessions.columns.user'),
    value: (row) => row.user || row.ip,
    fixed: true,
  },
  { id: 'ip', label: t('services.captive_portal.sessions.columns.ip'), value: (row) => row.ip },
  { id: 'mac', label: t('services.captive_portal.sessions.columns.mac'), value: (row) => row.mac },
  { id: 'zone', label: t('services.captive_portal.sessions.columns.zone'), value: zoneOf },
  {
    id: 'since',
    label: t('services.captive_portal.sessions.columns.since'),
    value: (row) => row.since,
  },
  {
    id: 'bytes_in',
    label: t('services.captive_portal.sessions.columns.bytes_in'),
    value: (row) => row.bytesIn,
    hidden: true,
  },
  {
    id: 'bytes_out',
    label: t('services.captive_portal.sessions.columns.bytes_out'),
    value: (row) => row.bytesOut,
    hidden: true,
  },
  {
    id: 'last_accessed',
    label: t('services.captive_portal.sessions.columns.last_accessed'),
    value: (row) => row.lastAccessed,
    hidden: true,
  },
  {
    id: 'session',
    label: t('services.captive_portal.sessions.columns.session'),
    value: (row) => row.id,
    hidden: true,
  },
])
const table = useDataTable({ rows, columns, rowKey: (row) => row.id })

const filtered = computed(() => search.value !== '' || picked.value.length > 0)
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
            class="visually-hidden"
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
        :table="table"
        :caption="$t('services.captive_portal.sessions.caption')"
        :to="(row) => editPath(servicesPaths.captivePortalSessions, row.id)"
        :loading="list.loading"
      >
        <template #cell="{ id, row, to }">
          <BTh
            v-if="id === 'user'"
            scope="row"
          >
            <RowLink :to="to">{{ row.user || row.ip }}</RowLink>
          </BTh>
          <BTd v-else-if="id === 'ip'">{{ row.ip }}</BTd>
          <BTd v-else-if="id === 'mac'">{{ row.mac }}</BTd>
          <BTd v-else-if="id === 'zone'">{{ zoneOf(row) }}</BTd>
          <BTd v-else-if="id === 'since'">{{ formatDateTime(row.since) }}</BTd>
          <BTd v-else-if="id === 'bytes_in'">{{ formatBytes(row.bytesIn) }}</BTd>
          <BTd v-else-if="id === 'bytes_out'">{{ formatBytes(row.bytesOut) }}</BTd>
          <BTd v-else-if="id === 'last_accessed'">{{ formatDateTime(row.lastAccessed) }}</BTd>
          <BTd v-else>{{ row.id }}</BTd>
        </template>
        <template #empty>
          <EmptyState
            v-if="filtered"
            :text="$t('services.common.no_matches')"
          />
        </template>
      </DataTable>
    </TableContainer>
  </ServicePage>
</template>
