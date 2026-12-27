<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import { refDebounced } from '@vueuse/core'
import { mdiAutorenew } from '@mdi/js'
import Notice from '@/features/app/components/Notice.vue'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useColumns, type DataColumn } from '@/features/app/components/table/useColumns'
import { useBackgroundPoll } from '@/features/app/composables/useBackgroundPoll'
import { useMessage } from '@/lib/useMessage'
import { useLogStore, type LogEntry } from '../../stores/logStore'
import LogTable from './LogTable.vue'
import { severities, severityClass } from './severities'

/**
 * The log file of a service, the newest entries at the bottom: searched and
 * filtered by severity by the firewall, and kept up to date while Auto refresh is
 * on. `service` is the log's scope, as upstream's Log File pages
 * name it (`/ui/diagnostics/log/core/<service>`), e.g. "kea". `process`
 * keeps the entries of that process only, for a log several daemons share
 * (Kea's) or the system log.
 */
const props = withDefaults(defineProps<{ service: string; module?: string; process?: string }>(), {
  module: 'core',
  process: undefined,
})

const { t } = useTranslation()
const { render } = useMessage()
// The log is fixed for the life of the component.
const log = useLogStore().log(props.service, props.module, props.process)

const search = shallowRef('')
const typed = refDebounced(search, 400)
const severity = shallowRef('')
const load = () => log.load({ search: typed.value, severity: severity.value })
watch([typed, severity], load, { immediate: true })

// Each round has the firewall read the log anew: less often than the Live View.
const autoRefresh = shallowRef(true)
useBackgroundPoll(() => log.poll(), 5000, { enabled: autoRefresh })

const refreshing = shallowRef(false)
async function refresh() {
  refreshing.value = true
  // Too far behind for a round to add anything.
  await (log.behind ? load() : log.poll())
  refreshing.value = false
}

const severityOptions = computed(() => [
  { value: '', label: t('app.log.all_severities') },
  ...severities.map((value) => ({ value, label: value })),
])

const columns = computed((): DataColumn<LogEntry>[] => [
  {
    key: 'time',
    title: t('app.log.columns.time'),
    rowHeader: true,
    cellProps: { class: 'font-weight-regular text-no-wrap' },
  },
  { key: 'severity', title: t('app.log.columns.severity') },
  { key: 'process', title: t('app.log.columns.process') },
  { key: 'pid', title: t('app.log.columns.pid'), hidden: true },
  {
    key: 'message',
    title: t('app.log.columns.message'),
    // On a small screen the table scrolls sideways, rather than wrap at each word.
    minWidth: '24rem',
    cellProps: { class: 'text-mono text-break text-body-small' },
  },
])
const table = useColumns(columns)

const idPrefix = `log-${props.module}-${props.service}`
</script>

<template>
  <TableContainer
    :empty="log.empty"
    :error="log.error"
  >
    <template #empty>{{ $t('app.log.empty') }}</template>
    <template #toolbar>
      <TableToolbar
        :table="table"
        refreshable
        :loading="log.loading || refreshing"
        @refresh="refresh"
      >
        <SearchField v-model="search" />
        <label
          :for="`${idPrefix}-severity`"
          class="d-sr-only"
          >{{ $t('app.log.severity_filter') }}</label
        >
        <OptionSelect
          :id="`${idPrefix}-severity`"
          v-model="severity"
          :options="severityOptions"
          small
        >
          <template #option="{ option }">
            <v-status-chip
              v-if="option.value"
              :class="severityClass(option.value)"
              >{{ option.label }}</v-status-chip
            >
            <template v-else>{{ option.label }}</template>
          </template>
        </OptionSelect>
        <template #tools>
          <v-btn
            :id="`${idPrefix}-auto-refresh`"
            :prepend-icon="mdiAutorenew"
            :active="autoRefresh"
            :aria-pressed="autoRefresh ? 'true' : 'false'"
            variant="text"
            @click="autoRefresh = !autoRefresh"
          >
            {{ $t('app.log.auto_refresh') }}
          </v-btn>
        </template>
      </TableToolbar>
    </template>
    <Notice
      v-if="log.refreshError"
      variant="warning"
    >
      {{ render(log.refreshError) }}
    </Notice>
    <LogTable
      :log="log"
      :headers="table.headers"
      :caption="$t('app.log.caption')"
      @reload="load"
    />
  </TableContainer>
</template>
