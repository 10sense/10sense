<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useTranslation } from 'i18next-vue'
import { mdiClose, mdiDownload, mdiPlay, mdiStop } from '@mdi/js'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import InterfaceBadge from '@/features/app/components/interfaces/InterfaceBadge.vue'
import { useNetworkInterfaceColors } from '@/features/app/components/interfaces/useNetworkInterfaceColors'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { useBackgroundPoll } from '@/features/app/composables/useBackgroundPoll'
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
const { list, control, download, removal } = store
const text = useCaptureText()
const { t } = useTranslation()
useNetworkInterfaceColors(() => list.rows.flatMap(text.interfaceNames))

onMounted(() => {
  if (!store.choices.data && !store.choices.loading) void store.choices.load()
})
// Jobs start, end (at their count) and come and go without this page: it keeps
// up with them. A poll does not dim the table, as a reload would each second.
useBackgroundPoll(async () => list.loading || list.load(), 1000, { whileHidden: true })

/** The row's icon buttons, by what they do to which job: their tooltip and accessible name. */
const controlLabel = (job: CaptureJob) =>
  t(
    job.running ? 'interfaces.packet_capture.stop_named' : 'interfaces.packet_capture.start_named',
    { name: text.name(job) }
  )
const downloadLabel = (job: CaptureJob) =>
  t('interfaces.packet_capture.download_named', { name: text.name(job) })
const removeLabel = (job: CaptureJob) =>
  t('interfaces.packet_capture.remove_named', { name: text.name(job) })

/** The job being removed, for the spinner on its button. */
const removing = ref<string>()
async function remove(job: CaptureJob) {
  removing.value = job.id
  await removal.run(job.id, text.name(job))
  removing.value = undefined
}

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
      <ListTable
        :caption="$t('interfaces.packet_capture.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(interfacesPaths.packetCapture, row.id)"
        :loading="list.loading && list.empty === null"
      >
        <template #header>
          <th scope="col" />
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
          <td>
            <span class="d-inline-flex flex-wrap ga-1">
              <InterfaceBadge
                v-for="name in text.interfaceNames(row)"
                :key="name"
                :name="name"
              />
            </span>
          </td>
          <td class="text-break">{{ text.filter(row) }}</td>
          <td>{{ row.count === '0' ? $t('interfaces.packet_capture.unlimited') : row.count }}</td>
          <td class="text-end text-no-wrap">
            <v-tooltip
              :text="controlLabel(row)"
              location="bottom"
            >
              <template #activator="{ props: activator }">
                <v-btn
                  v-bind="activator"
                  variant="tonal"
                  size="small"
                  :color="row.running ? 'error' : 'success'"
                  class="me-2"
                  :aria-label="controlLabel(row)"
                  :loading="control.running === row.id"
                  :disabled="control.busy"
                  @click="control.run(row.running ? 'stop' : 'start', row.id)"
                >
                  <v-icon
                    :icon="row.running ? mdiStop : mdiPlay"
                    aria-hidden="true"
                  />
                </v-btn>
              </template>
            </v-tooltip>
            <v-tooltip
              :text="downloadLabel(row)"
              location="bottom"
            >
              <template #activator="{ props: activator }">
                <v-btn
                  v-bind="activator"
                  variant="tonal"
                  size="small"
                  class="me-2"
                  :aria-label="downloadLabel(row)"
                  :loading="download.running === row.id"
                  :disabled="download.busy"
                  @click="download.run(row.id)"
                >
                  <v-icon
                    :icon="mdiDownload"
                    aria-hidden="true"
                  />
                </v-btn>
              </template>
            </v-tooltip>
            <!-- A running job is stopped first: removing it would end the capture unseen. -->
            <v-tooltip
              :text="removeLabel(row)"
              location="bottom"
            >
              <template #activator="{ props: activator }">
                <ConfirmingButton
                  v-bind="activator"
                  variant="text"
                  size="small"
                  :aria-label="removeLabel(row)"
                  :title="$t('interfaces.packet_capture.remove.title')"
                  :message="$t('interfaces.packet_capture.remove.message')"
                  :confirm-label="$t('interfaces.packet_capture.remove.label')"
                  :loading="removal.busy && removing === row.id"
                  :disabled="row.running || removal.busy"
                  @confirm="remove(row)"
                >
                  <v-icon
                    :icon="mdiClose"
                    aria-hidden="true"
                  />
                </ConfirmingButton>
              </template>
            </v-tooltip>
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
