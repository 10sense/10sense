<script setup lang="ts">
import { onMounted } from 'vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { usePolling } from '@/features/reporting/composables/usePolling'
import ServicePage from '../../components/ServicePage.vue'
import { editPath, servicesPaths } from '../../paths'
import { peerStatus } from '../statusDot'
import { useNtpdStatusStore } from '../stores/status'

/** The time servers ntpd talks to and how it fares with them (upstream's Status); a peer opens in a drawer. */
const store = useNtpdStatusStore()
const { report } = store
onMounted(() => void report.load())
// ntpd polls its peers every few seconds at the least: the table follows.
usePolling(() => report.load(), 30_000)
</script>

<template>
  <ServicePage
    page="networkTime"
    :error="report.error"
    :retry="report.load"
  >
    <TableContainer :empty="store.empty">
      <template #empty>{{ $t('services.network_time.status.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          refreshable
          :loading="report.loading"
          @refresh="report.load()"
        />
      </template>
      <ListTable
        :caption="$t('services.network_time.status.caption')"
        :rows="store.rows"
        :row-key="(row) => row.server"
        :to="(row) => editPath(servicesPaths.networkTimeStatus, row.server)"
        :loading="report.loading"
      >
        <template #header>
          <th
            scope="col"
            :title="report.data?.meta.key.server"
          >
            {{ $t('services.network_time.status.columns.server') }}
          </th>
          <th scope="col">{{ $t('services.network_time.status.columns.status') }}</th>
          <th
            scope="col"
            :title="report.data?.meta.key.refid"
          >
            {{ $t('services.network_time.status.columns.refid') }}
          </th>
          <th
            scope="col"
            :title="report.data?.meta.key.stratum"
          >
            {{ $t('services.network_time.status.columns.stratum') }}
          </th>
          <th
            scope="col"
            :title="report.data?.meta.key.offset"
          >
            {{ $t('services.network_time.status.columns.offset') }}
          </th>
        </template>
        <template #row="{ row, to }">
          <th scope="row">
            <StatusDot :status="peerStatus(row, store.statusName(row))" />
            <RowLink :to="to">{{ row.server }}</RowLink>
          </th>
          <td>{{ store.statusName(row) || row.status }}</td>
          <td>{{ row.refid }}</td>
          <td>{{ row.stratum }}</td>
          <td>{{ row.offset }}</td>
        </template>
      </ListTable>
    </TableContainer>
  </ServicePage>
</template>
