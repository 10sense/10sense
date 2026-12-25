<script setup lang="ts">
import { addressContext } from '@/features/app/addressContext'
import IpAddressLabel from '@/features/app/components/IpAddressLabel.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import { msg } from '@shared/i18n/message'
import type { RowStatus } from '@/features/app/components/table/status'
import type { PingJob } from '../stores/toolsStore'

/** Ping jobs with live statistics and per-job Start/Stop/Remove actions. */
defineProps<{
  jobs: PingJob[]
  loading: boolean
  /** Hides the "no jobs" text when the list failed to load. */
  failed: boolean
  /** Jobs with a request in flight; their actions are disabled. */
  busyIds: string[]
}>()
const emit = defineEmits<{ start: [id: string]; stop: [id: string]; remove: [id: string] }>()

/** The newest request of a running job may still be on its way. */
const missingReplies = (job: PingJob) =>
  Number(job.sent) - Number(job.received) - (job.running ? 1 : 0)

const unanswered = (job: PingJob) =>
  Number(job.received) === 0 && (!!job.lastError || missingReplies(job) > 0)

/** Grey when stopped; a running job shows what the replies say about the host. */
function health(job: PingJob): RowStatus {
  if (!job.running) return { severity: 'secondary', label: msg('tools.ping.status.stopped') }
  if (unanswered(job)) return { severity: 'danger', label: msg('tools.ping.status.no_reply') }
  if (Number(job.received) === 0)
    return { severity: 'secondary', label: msg('tools.ping.status.waiting') }
  if (missingReplies(job) > 0)
    return { severity: 'warning', label: msg('tools.ping.status.packet_loss') }
  return { severity: 'success', label: msg('tools.ping.status.replying') }
}

const rowClass = (job: PingJob) => (job.running ? '' : 'text-medium-emphasis')
</script>

<template>
  <ListTable
    :caption="$t('tools.ping.jobs.caption')"
    :rows="jobs"
    :row-key="(j) => j.id"
    :row-class="rowClass"
    :loading="loading"
    :empty-text="failed ? undefined : $t('tools.ping.jobs.empty')"
  >
    <template #header>
      <th scope="col">{{ $t('tools.ping.jobs.columns.host') }}</th>
      <th scope="col">{{ $t('tools.ping.jobs.columns.source') }}</th>
      <th scope="col">{{ $t('tools.ping.jobs.columns.sent') }}</th>
      <th scope="col">{{ $t('tools.ping.jobs.columns.received') }}</th>
      <th scope="col">{{ $t('tools.ping.jobs.columns.loss') }}</th>
      <th scope="col">{{ $t('tools.ping.jobs.columns.min') }}</th>
      <th scope="col">{{ $t('tools.ping.jobs.columns.avg') }}</th>
      <th scope="col">{{ $t('tools.ping.jobs.columns.max') }}</th>
      <th scope="col">{{ $t('tools.ping.jobs.columns.stddev') }}</th>
      <th scope="col">{{ $t('tools.ping.jobs.columns.actions') }}</th>
    </template>
    <template #row="{ row }">
      <th
        scope="row"
        class="text-no-wrap"
      >
        <StatusDot :status="health(row)" /><IpAddressLabel
          :address="row.hostname"
          :context="addressContext('address', { description: row.description })"
        />
        <div
          v-if="row.description"
          class="text-body-small font-weight-regular"
          :class="{ 'text-medium-emphasis': row.running }"
        >
          {{ row.description }}
        </div>
        <div
          v-if="row.lastError || unanswered(row)"
          class="text-body-small font-weight-regular text-wrap"
          :class="{ 'text-error': row.running }"
        >
          {{ row.lastError || $t('tools.ping.jobs.no_reply') }}
        </div>
      </th>
      <td>
        <IpAddressLabel
          v-if="row.source"
          :address="row.source"
          :context="{ name: 'address' }"
        />
      </td>
      <td>{{ row.sent }}</td>
      <td>{{ row.received }}</td>
      <td>{{ row.loss }}</td>
      <td>{{ row.min }}</td>
      <td>{{ row.avg }}</td>
      <td>{{ row.max }}</td>
      <td>{{ row.stddev }}</td>
      <td class="text-no-wrap">
        <v-btn
          variant="text"
          size="small"
          class="pa-0 me-3"
          :aria-label="
            row.running
              ? $t('tools.ping.jobs.stop_label', { host: row.hostname })
              : $t('tools.ping.jobs.start_label', { host: row.hostname })
          "
          :disabled="busyIds.includes(row.id)"
          @click="row.running ? emit('stop', row.id) : emit('start', row.id)"
        >
          {{ row.running ? $t('tools.ping.jobs.stop') : $t('tools.ping.jobs.start') }}
        </v-btn>
        <v-btn
          variant="text"
          size="small"
          class="pa-0 text-error"
          :aria-label="$t('tools.ping.jobs.remove_label', { host: row.hostname })"
          :disabled="busyIds.includes(row.id)"
          @click="emit('remove', row.id)"
        >
          {{ $t('common.remove') }}
        </v-btn>
      </td>
    </template>
  </ListTable>
</template>
