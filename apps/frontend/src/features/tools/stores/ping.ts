import { reactive } from 'vue'
import { getJson, postJson } from '@/lib/api'
import { rejection } from '@shared/zod/common.dto'
import {
  PingActionSchema,
  PingCreateSchema,
  PingJobsSchema,
  type PingJobWire,
} from '@shared/zod/diagnostics/ping.dto'
import { msg, text as serverText, type Message } from '@shared/i18n/message'
import { failure } from '@/lib/apiErrors'
import { DiagnosticsPing } from '@shared/api/generated/rules/diagnostics'
import { modelValidator, type FormValidator } from '@/features/app/validation/formValidator'
import { nodeOf, readModel, writeModel, type ModelOptions, type ModelValues } from '@/lib/modelForm'
import { pingFields } from '../fields'
import { listSlice, type ListSlice } from '@/store/slices'

// Ping (OPNsense\Diagnostics\Api\PingController), part of the tools store (`useToolsStore().ping`).
// A ping is a job on the firewall: `set` creates it, start/stop/remove act on
// it and search_jobs reports its statistics. A started job runs until it is
// stopped (at most a day), whether or not this page is open.
//
// Upstream quirk: search_jobs only reports an error ping logged since the
// previous call (ping.py read_latest_stats), so "sendto: Host is down" comes
// and goes between polls. The last one is kept until a reply arrives.

export interface PingJob {
  id: string
  running: boolean
  hostname: string
  source: string
  description: string
  sent: string
  received: string
  loss: string
  min: string
  avg: string
  max: string
  stddev: string
  lastError: string
}

const text = (value: string | number | null | undefined) =>
  value === null || value === undefined ? '' : String(value)

function toJob(row: PingJobWire): PingJob {
  return {
    id: row.id,
    running: row.status === 'running',
    hostname: row.hostname,
    source: row.source_address ?? '',
    description: row.description ?? '',
    sent: text(row.send),
    received: text(row.received),
    loss: text(row.loss),
    min: text(row.min),
    avg: text(row.avg),
    max: text(row.max),
    stddev: text(row['std-dev']),
    lastError: row.last_error ?? '',
  }
}

function keepError(job: PingJob, before: PingJob | undefined): PingJob {
  // A reply, or counters that went back (the job was restarted), end it.
  const stillFailing =
    before && job.received === before.received && Number(job.sent) >= Number(before.sent)
  return job.lastError || !stillFailing ? job : { ...job, lastError: before.lastError }
}

const actionErrors = {
  start: { failed: 'tools.ping.errors.start', rejected: 'tools.ping.errors.start_rejected' },
  stop: { failed: 'tools.ping.errors.stop', rejected: 'tools.ping.errors.stop_rejected' },
  remove: { failed: 'tools.ping.errors.remove', rejected: 'tools.ping.errors.remove_rejected' },
} as const

export interface PingSlice {
  /** The form, by model path (`settings.hostname`). */
  defaults: ModelValues | null
  options: ModelOptions
  loadError: Message[] | null
  validations: Record<string, string>
  /** Failure of the last start, stop or remove. */
  error: Message[] | null
  starting: boolean
  /** The form's own checks, from the model's rules. */
  validator: FormValidator<ModelValues>
  jobs: ListSlice<PingJob>
  /** Jobs with a start, stop or remove in flight. */
  busyIds: string[]
  open(): Promise<void>
  start(form: ModelValues): Promise<void>
  startJob(id: string): Promise<void>
  stopJob(id: string): Promise<void>
  removeJob(id: string): Promise<void>
}

export function pingSlice(): PingSlice {
  // Only the latest call may write state.
  let latestOpen = 0

  const jobs = listSlice<PingJob>({
    loadFailed: msg('tools.ping.errors.load_jobs'),
    async fetch(previous) {
      const { rows } = PingJobsSchema.parse(await getJson('/diagnostics/ping/search_jobs'))
      const before = new Map(previous.map((job) => [job.id, job]))
      return rows.map((row) => keepError(toJob(row), before.get(row.id)))
    },
  })

  const state: PingSlice = reactive({
    defaults: null as ModelValues | null,
    options: {} as ModelOptions,
    loadError: null as Message[] | null,
    validations: {} as Record<string, string>,
    error: null as Message[] | null,
    starting: false,
    validator: modelValidator(pingFields, DiagnosticsPing),
    jobs,
    busyIds: [] as string[],

    async open() {
      const call = ++latestOpen
      state.loadError = null
      state.error = null
      state.validations = {}
      try {
        const { values, options } = readModel(
          nodeOf(await getJson('/diagnostics/ping/get'), 'ping'),
          pingFields
        )
        if (call !== latestOpen) return
        state.options = options
        state.defaults = values
      } catch (error) {
        if (call === latestOpen) state.loadError = failure(error, msg('tools.ping.errors.load'))
      }
    },

    /** Creates a job and starts it. */
    async start(form: ModelValues) {
      if (state.starting) return
      state.starting = true
      state.error = null
      state.validations = {}
      try {
        const result = PingCreateSchema.parse(
          await postJson('/diagnostics/ping/set', { ping: writeModel(form, pingFields) })
        )
        if (result.result !== 'ok' || !result.uuid) {
          const rejected = rejection(result, 'ping', [msg('tools.ping.errors.rejected')])
          state.validations = rejected.validations
          state.error = rejected.error
          return
        }
        await act('start', result.uuid)
      } catch (error) {
        state.error = failure(error, msg('tools.ping.errors.create'))
      } finally {
        state.starting = false
      }
    },

    startJob: (id: string) => act('start', id),
    stopJob: (id: string) => act('stop', id),
    removeJob: (id: string) => act('remove', id),
  })

  async function act(action: 'start' | 'stop' | 'remove', jobid: string) {
    // A second click on a busy job would race the first one.
    if (state.busyIds.includes(jobid)) return
    state.busyIds.push(jobid)
    state.error = null
    try {
      const result = PingActionSchema.parse(
        await postJson(`/diagnostics/ping/${action}/{jobid}`, {}, { jobid })
      )
      if (result.status !== 'ok') {
        state.error = result.status_msg
          ? [serverText(result.status_msg)]
          : [msg(actionErrors[action].rejected)]
      }
    } catch (error) {
      state.error = failure(error, msg(actionErrors[action].failed))
    } finally {
      state.busyIds = state.busyIds.filter((id) => id !== jobid)
    }
    await jobs.load()
  }

  return state
}
