<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import { watchDebounced } from '@vueuse/core'
import { BTd, BTh } from 'bootstrap-vue-next'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import DangerZoneSection from '@/features/app/components/DangerZoneSection.vue'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import InterfaceBadge from '@/features/app/components/interfaces/InterfaceBadge.vue'
import { useNetworkInterfaceColors } from '@/features/app/components/interfaces/useNetworkInterfaceColors'
import DataTable from '@/features/app/components/table/LegacyDataTable.vue'
import EmptyState from '@/features/app/components/table/EmptyState.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useDataTable, type DataColumn } from '@/features/app/components/table/useDataTable'
import ActionError from '@/features/app/components/ActionError.vue'
import { formatDateTime } from '@/lib/format'
import { useInterfacesStore } from '@/store/interfacesStore'
import ServicePage from '../../components/ServicePage.vue'
import { editPath, servicesPaths } from '../../paths'
import IdsGate from '../components/IdsGate.vue'
import { alertStatus } from '../alertStatus'
import { useIdsAlertsStore, type Alert } from '../stores/alerts'
import { useIdsServiceStore } from '../stores/service'

/**
 * Suricata's alerts, newest first, a page at a time: the firewall reads its
 * log until the page is full, so it neither sorts them nor counts them all.
 */
const alerts = useIdsAlertsStore()
const { list, logs, dropLog } = alerts
const { control } = useIdsServiceStore()
const interfaces = useInterfacesStore()
const { t } = useTranslation()

const interfaceOf = (alert: Alert) => interfaces.byDevice.get(alert.device)?.name ?? alert.device
useNetworkInterfaceColors(computed(() => list.rows.map(interfaceOf)))

const columns = computed((): DataColumn<Alert>[] => [
  {
    id: 'time',
    label: t('services.intrusion_detection.alerts.columns.time'),
    value: (row) => row.time ?? 0,
    fixed: true,
  },
  {
    id: 'action',
    label: t('services.intrusion_detection.alerts.columns.action'),
    value: (row) => row.action,
  },
  {
    id: 'interface',
    label: t('services.intrusion_detection.alerts.columns.interface'),
    value: interfaceOf,
  },
  {
    id: 'source',
    label: t('services.intrusion_detection.alerts.columns.source'),
    value: (row) => row.source,
  },
  {
    id: 'source_port',
    label: t('services.intrusion_detection.alerts.columns.source_port'),
    value: (row) => row.sourcePort,
    hidden: true,
  },
  {
    id: 'destination',
    label: t('services.intrusion_detection.alerts.columns.destination'),
    value: (row) => row.destination,
  },
  {
    id: 'destination_port',
    label: t('services.intrusion_detection.alerts.columns.destination_port'),
    value: (row) => row.destinationPort,
    hidden: true,
  },
  {
    id: 'protocol',
    label: t('services.intrusion_detection.alerts.columns.protocol'),
    value: (row) => row.protocol,
    hidden: true,
  },
  {
    id: 'sid',
    label: t('services.intrusion_detection.alerts.columns.sid'),
    value: (row) => row.sid,
    hidden: true,
  },
  {
    id: 'message',
    label: t('services.intrusion_detection.alerts.columns.message'),
    value: (row) => row.message,
  },
])
const table = useDataTable({
  rows: () => list.rows,
  // The firewall gives them newest first, and sorts them no other way.
  columns: () => columns.value.map((column) => ({ ...column, unsortable: true })),
  rowKey: (row) => row.id,
  server: { total: () => list.total },
})

const query = () => ({ page: table.page, itemsPerPage: table.pageSize, sortBy: [] })
watch(
  () => [table.page, table.pageSize],
  () => void list.load(query())
)
// A new search, filter or log starts again on the first page.
watchDebounced(
  () => [alerts.filters.search, alerts.filters.action, alerts.filters.log],
  () => (table.page === 1 ? void list.load(query()) : table.setPage(1)),
  { debounce: 400 }
)
onMounted(() => {
  void list.load(query())
  void logs.load()
})

const actionOptions = computed(() => [
  { value: '', label: t('services.intrusion_detection.alerts.all_actions') },
  { value: 'allowed', label: t('services.intrusion_detection.alerts.actions.allowed') },
  { value: 'blocked', label: t('services.intrusion_detection.alerts.actions.blocked') },
])
const actionLabel = (action: string) =>
  action === 'allowed'
    ? t('services.intrusion_detection.alerts.actions.allowed')
    : action === 'blocked'
      ? t('services.intrusion_detection.alerts.actions.blocked')
      : action

/** The current log first, then the rotated ones, by their newest alert. */
const logOptions = computed(() =>
  (logs.data ?? []).map((log) => ({
    value: log.id,
    label: log.id
      ? log.modified
        ? formatDateTime(log.modified)
        : log.filename
      : t('services.intrusion_detection.alerts.current_log'),
  }))
)
const chosenLog = computed(() => logs.data?.find((log) => log.id === alerts.filters.log))

const filtered = computed(() => alerts.filters.search !== '' || alerts.filters.action !== '')
const empty = computed(() => (filtered.value && list.empty !== null ? false : list.empty))
</script>

<template>
  <ServicePage
    page="ids"
    :control="control"
    :error="list.error"
    :retry="list.reload"
  >
    <IdsGate />
    <TableContainer :empty="empty">
      <template #empty>{{ $t('services.intrusion_detection.alerts.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          :table="table"
          refreshable
          :loading="list.loading"
          @refresh="list.reload()"
        >
          <SearchField v-model="alerts.filters.search" />
          <label
            for="ids-alerts-action"
            class="visually-hidden"
            >{{ $t('services.intrusion_detection.alerts.action_filter') }}</label
          >
          <OptionSelect
            id="ids-alerts-action"
            v-model="alerts.filters.action"
            :options="actionOptions"
            small
          />
          <template v-if="logOptions.length > 1">
            <label
              for="ids-alerts-log"
              class="visually-hidden"
              >{{ $t('services.intrusion_detection.alerts.log_filter') }}</label
            >
            <OptionSelect
              id="ids-alerts-log"
              v-model="alerts.filters.log"
              :options="logOptions"
              small
            />
          </template>
        </TableToolbar>
      </template>
      <DataTable
        :table="table"
        :caption="$t('services.intrusion_detection.alerts.caption')"
        :to="(row) => editPath(servicesPaths.idsAlerts, row.id)"
        :loading="list.loading"
        open-total
      >
        <template #cell="{ id, row, to }">
          <BTh
            v-if="id === 'time'"
            scope="row"
          >
            <RowLink :to="to">{{
              row.time
                ? formatDateTime(row.time)
                : $t('services.intrusion_detection.alerts.no_time')
            }}</RowLink>
          </BTh>
          <BTd
            v-else-if="id === 'action'"
            class="text-nowrap"
          >
            <StatusDot :status="alertStatus(row.action)" />
            {{ actionLabel(row.action) }}
          </BTd>
          <BTd v-else-if="id === 'interface'">
            <InterfaceBadge
              v-if="row.device"
              :name="interfaceOf(row)"
            />
          </BTd>
          <BTd v-else-if="id === 'source'">{{ row.source }}</BTd>
          <BTd v-else-if="id === 'source_port'">{{ row.sourcePort }}</BTd>
          <BTd v-else-if="id === 'destination'">{{ row.destination }}</BTd>
          <BTd v-else-if="id === 'destination_port'">{{ row.destinationPort }}</BTd>
          <BTd v-else-if="id === 'protocol'">{{ row.protocol }}</BTd>
          <BTd v-else-if="id === 'sid'">{{ row.sid }}</BTd>
          <BTd v-else>{{ row.message }}</BTd>
        </template>
        <template #empty>
          <EmptyState
            v-if="filtered"
            :text="$t('services.common.no_matches')"
          />
        </template>
      </DataTable>
    </TableContainer>

    <DangerZoneSection
      v-if="chosenLog && (filtered || list.empty === false)"
      class="mt-3"
      aria-labelledby="ids-alerts-danger"
    >
      <h2
        id="ids-alerts-danger"
        class="fs-6 fw-semibold mb-3"
      >
        {{ $t('services.common.danger_zone') }}
      </h2>
      <ActionError :action="dropLog" />
      <div>
        <ConfirmingButton
          color="error"
          variant="flat"
          size="small"
          :title="$t('services.intrusion_detection.alerts.drop_log.title')"
          :message="$t('services.intrusion_detection.alerts.drop_log.message')"
          :confirm-label="$t('services.intrusion_detection.alerts.drop_log.label')"
          :loading="dropLog.busy"
          @confirm="dropLog.run(chosenLog.filename)"
        >
          {{ $t('services.intrusion_detection.alerts.drop_log.label') }}
        </ConfirmingButton>
      </div>
    </DangerZoneSection>
  </ServicePage>
</template>
