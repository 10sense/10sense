<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import Notice from '@/features/settings/components/common/Notice.vue'
import { usePolling } from '@/features/reporting/composables/usePolling'
import ServicePage from '../../components/ServicePage.vue'
import { editPath, servicesPaths } from '../../paths'
import MonitGate from '../components/MonitGate.vue'
import { monitStatus } from '../statusDot'
import { useMonitServiceStore } from '../stores/service'
import { useMonitSettingsStore } from '../stores/settings'
import { useMonitStatusStore } from '../stores/status'

/** What Monit checks now, as upstream's Status page; a service's report opens in a drawer. */
const store = useMonitStatusStore()
const { report } = store
const service = useMonitServiceStore()
const { control } = service
/** While Monit is off, the gate says so: no second notice. */
const settings = useMonitSettingsStore()
onMounted(() => {
  void report.load()
  if (!service.status.data) void service.status.load()
})

/**
 * Monit runs but does not answer yet: it opens its status socket only once
 * its start delay (Start Delay, 120 s by default) has passed. Asked again
 * until it does.
 */
const starting = computed(() => report.data?.running === false && service.status.data === 'running')
usePolling(() => (starting.value ? report.load() : Promise.resolve()), 10_000)
</script>

<template>
  <ServicePage
    page="monit"
    :control="control"
    :error="report.error"
    :retry="report.load"
  >
    <MonitGate />
    <template v-if="report.data?.running === false">
      <Notice
        v-if="starting"
        variant="info"
      >
        {{ $t('services.monit.status.starting') }}
      </Notice>
      <Notice
        v-else-if="settings.enabled !== false"
        variant="warning"
      >
        {{ $t('services.monit.status.not_running') }}
      </Notice>
    </template>
    <TableContainer
      v-else
      :empty="store.empty"
    >
      <template #empty>{{ $t('services.monit.status.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          refreshable
          :loading="report.loading"
          @refresh="report.load()"
        />
      </template>
      <ListTable
        :caption="$t('services.monit.status.caption')"
        :rows="store.rows"
        :row-key="(row) => row.name"
        :to="(row) => editPath(servicesPaths.monitStatus, row.name)"
        :loading="report.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('services.monit.status.columns.name') }}</BTh>
          <BTh scope="col">{{ $t('services.monit.status.columns.type') }}</BTh>
          <BTh scope="col">{{ $t('services.monit.status.columns.monitoring') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTh scope="row">
            <StatusDot :status="monitStatus(row)" />
            <RowLink :to="to">{{ row.name }}</RowLink>
          </BTh>
          <BTd>{{ row.type }}</BTd>
          <BTd>{{ row.monitoring }}</BTd>
        </template>
      </ListTable>
    </TableContainer>
  </ServicePage>
</template>
