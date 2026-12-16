<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useTranslation } from 'i18next-vue'
import { watchDebounced } from '@vueuse/core'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import DangerZoneSection from '@/features/app/components/DangerZoneSection.vue'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import InterfaceBadge from '@/features/app/components/interfaces/InterfaceBadge.vue'
import { useNetworkInterfaceColors } from '@/features/app/components/interfaces/useNetworkInterfaceColors'
import DataTable from '@/features/app/components/table/DataTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useColumns, type DataColumn } from '@/features/app/components/table/useColumns'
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
    key: 'time',
    title: t('services.intrusion_detection.alerts.columns.time'),
    value: (row) => row.time ?? 0,
    rowHeader: true,
  },
  {
    key: 'action',
    title: t('services.intrusion_detection.alerts.columns.action'),
    cellProps: { class: 'text-no-wrap' },
  },
  {
    key: 'interface',
    title: t('services.intrusion_detection.alerts.columns.interface'),
    value: interfaceOf,
  },
  {
    key: 'source',
    title: t('services.intrusion_detection.alerts.columns.source'),
  },
  {
    key: 'source_port',
    title: t('services.intrusion_detection.alerts.columns.source_port'),
    value: (row) => row.sourcePort,
    hidden: true,
  },
  {
    key: 'destination',
    title: t('services.intrusion_detection.alerts.columns.destination'),
  },
  {
    key: 'destination_port',
    title: t('services.intrusion_detection.alerts.columns.destination_port'),
    value: (row) => row.destinationPort,
    hidden: true,
  },
  {
    key: 'protocol',
    title: t('services.intrusion_detection.alerts.columns.protocol'),
    hidden: true,
  },
  {
    key: 'sid',
    title: t('services.intrusion_detection.alerts.columns.sid'),
    hidden: true,
  },
  {
    key: 'message',
    title: t('services.intrusion_detection.alerts.columns.message'),
  },
])
const table = useColumns(computed(() => columns.value.map((c) => ({ ...c, sortable: false }))))

// The table asks for the page it shows (`update:options`). A new search, filter
// or log starts again on the first page.
const page = ref(1)
watchDebounced(
  () => [alerts.filters.search, alerts.filters.action, alerts.filters.log],
  () => (page.value === 1 ? void list.reload() : (page.value = 1)),
  { debounce: 400 }
)
onMounted(() => void logs.load())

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
            class="d-sr-only"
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
              class="d-sr-only"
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
        v-model:page="page"
        :headers="table.headers"
        :items="list.rows"
        item-value="id"
        :items-length="list.total"
        :caption="$t('services.intrusion_detection.alerts.caption')"
        :to="(row) => editPath(servicesPaths.idsAlerts, row.id)"
        :loading="list.loading"
        open-total
        @update:options="list.load"
      >
        <template #item.time="{ item: row, to }">
          <RowLink :to="to">{{
            row.time ? formatDateTime(row.time) : $t('services.intrusion_detection.alerts.no_time')
          }}</RowLink>
        </template>
        <template #item.action="{ item: row }">
          <StatusDot :status="alertStatus(row.action)" />
          {{ actionLabel(row.action) }}
        </template>
        <template #item.interface="{ item: row }">
          <InterfaceBadge
            v-if="row.device"
            :name="interfaceOf(row)"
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
        class="text-body-large font-weight-semibold mb-3"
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
