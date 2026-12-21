<script setup lang="ts">
import { onMounted } from 'vue'
import { useIntervalFn } from '@vueuse/core'
import { mdiDownload, mdiPlay, mdiStop } from '@mdi/js'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { msg } from '@shared/i18n/message'
import type { RowStatus } from '@/features/app/components/table/status'
import { createPath, editPath, interfacesPaths } from '../../paths'
import { usePacketCaptureStore, type CaptureJob } from '../stores/packetCapture'
import { useCaptureText } from '../useCaptureText'

/**
 * The capture jobs on the firewall. Add job opens the form, which starts the
 * new job; a row opens the job with its packets. A failed start, stop or
 * download from a row is a toast: the job's drawer shows its own.
 */
const store = usePacketCaptureStore()
const { list, control, download } = store
const text = useCaptureText()

onMounted(() => {
  void list.load()
  if (!store.choices.data && !store.choices.loading) void store.choices.load()
})
// Running jobs end on their own once they have their count of packets.
useIntervalFn(() => {
  if (!list.loading && list.rows.some((job) => job.running)) void list.load()
}, 2000)

const status = (job: CaptureJob): RowStatus =>
  job.running
    ? { severity: 'success', label: msg('interfaces.packet_capture.status.running') }
    : { severity: 'secondary', label: msg('interfaces.packet_capture.status.stopped') }
</script>

<template>
  <TabPage
    :error="list.error"
    :retry="list.load"
  >
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('interfaces.packet_capture.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        />
      </template>
      <ListTable
        :caption="$t('interfaces.packet_capture.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(interfacesPaths.packetCapture, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('interfaces.packet_capture.columns.job') }}</th>
          <th scope="col">{{ $t('interfaces.packet_capture.columns.interfaces') }}</th>
          <th scope="col">{{ $t('interfaces.packet_capture.columns.filter') }}</th>
          <th scope="col">{{ $t('interfaces.packet_capture.columns.count') }}</th>
          <th scope="col">
            <span class="d-sr-only">{{ $t('interfaces.packet_capture.columns.actions') }}</span>
          </th>
        </template>
        <template #row="{ row, to }">
          <th scope="row">
            <StatusDot :status="status(row)" />
            <RowLink :to="to">{{ text.name(row) }}</RowLink>
          </th>
          <td>{{ text.interfaces(row).join(', ') }}</td>
          <td class="text-break">{{ text.filter(row) }}</td>
          <td>{{ row.count === '0' ? $t('interfaces.packet_capture.unlimited') : row.count }}</td>
          <td class="text-end text-no-wrap">
            <v-btn
              variant="outlined"
              size="small"
              class="me-2"
              :title="
                row.running
                  ? $t('interfaces.packet_capture.stop_named', { name: text.name(row) })
                  : $t('interfaces.packet_capture.start_named', { name: text.name(row) })
              "
              :aria-label="
                row.running
                  ? $t('interfaces.packet_capture.stop_named', { name: text.name(row) })
                  : $t('interfaces.packet_capture.start_named', { name: text.name(row) })
              "
              :loading="control.running === row.id"
              :disabled="control.busy"
              @click="control.run(row.running ? 'stop' : 'start', row.id)"
            >
              <v-icon
                :icon="row.running ? mdiStop : mdiPlay"
                aria-hidden="true"
              />
            </v-btn>
            <v-btn
              variant="outlined"
              size="small"
              :title="$t('interfaces.packet_capture.download_named', { name: text.name(row) })"
              :aria-label="$t('interfaces.packet_capture.download_named', { name: text.name(row) })"
              :loading="download.running === row.id"
              :disabled="download.busy"
              @click="download.run(row.id)"
            >
              <v-icon
                :icon="mdiDownload"
                aria-hidden="true"
              />
            </v-btn>
          </td>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(interfacesPaths.packetCapture)">
          {{ $t('interfaces.packet_capture.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </TabPage>
</template>
