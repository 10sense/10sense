<script setup lang="ts">
import { BButton, BTd, BTh } from 'bootstrap-vue-next'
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

const rowClass = (job: PingJob) => (job.running ? '' : 'is-faded')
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
      <BTh scope="col">{{ $t('tools.ping.jobs.columns.host') }}</BTh>
      <BTh scope="col">{{ $t('tools.ping.jobs.columns.source') }}</BTh>
      <BTh scope="col">{{ $t('tools.ping.jobs.columns.sent') }}</BTh>
      <BTh scope="col">{{ $t('tools.ping.jobs.columns.received') }}</BTh>
      <BTh scope="col">{{ $t('tools.ping.jobs.columns.loss') }}</BTh>
      <BTh scope="col">{{ $t('tools.ping.jobs.columns.min') }}</BTh>
      <BTh scope="col">{{ $t('tools.ping.jobs.columns.avg') }}</BTh>
      <BTh scope="col">{{ $t('tools.ping.jobs.columns.max') }}</BTh>
      <BTh scope="col">{{ $t('tools.ping.jobs.columns.stddev') }}</BTh>
      <BTh scope="col">{{ $t('tools.ping.jobs.columns.actions') }}</BTh>
    </template>
    <template #row="{ row }">
      <BTh
        scope="row"
        class="text-nowrap"
      >
        <StatusDot :status="health(row)" />{{ row.hostname }}
        <div
          v-if="row.description"
          class="small fw-normal"
          :class="{ 'text-body-secondary': row.running }"
        >
          {{ row.description }}
        </div>
        <div
          v-if="row.lastError || unanswered(row)"
          class="small fw-normal text-wrap"
          :class="{ 'text-danger': row.running }"
        >
          {{ row.lastError || $t('tools.ping.jobs.no_reply') }}
        </div>
      </BTh>
      <BTd>{{ row.source }}</BTd>
      <BTd>{{ row.sent }}</BTd>
      <BTd>{{ row.received }}</BTd>
      <BTd>{{ row.loss }}</BTd>
      <BTd>{{ row.min }}</BTd>
      <BTd>{{ row.avg }}</BTd>
      <BTd>{{ row.max }}</BTd>
      <BTd>{{ row.stddev }}</BTd>
      <BTd class="text-nowrap">
        <BButton
          variant="link"
          size="sm"
          class="p-0 me-3"
          :aria-label="
            row.running
              ? $t('tools.ping.jobs.stop_label', { host: row.hostname })
              : $t('tools.ping.jobs.start_label', { host: row.hostname })
          "
          :disabled="busyIds.includes(row.id)"
          @click="row.running ? emit('stop', row.id) : emit('start', row.id)"
        >
          {{ row.running ? $t('tools.ping.jobs.stop') : $t('tools.ping.jobs.start') }}
        </BButton>
        <BButton
          variant="link"
          size="sm"
          class="p-0 text-danger"
          :aria-label="$t('tools.ping.jobs.remove_label', { host: row.hostname })"
          :disabled="busyIds.includes(row.id)"
          @click="emit('remove', row.id)"
        >
          {{ $t('common.remove') }}
        </BButton>
      </BTd>
    </template>
  </ListTable>
</template>
