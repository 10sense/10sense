import { defineStore } from 'pinia'
import type { ParseKeys } from 'i18next'
import { i18next } from '@shared/i18n'
import { getJson, postJson, postSearch } from '@/lib/api'
import { actionSlice, applySlice, editorSlice, listSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { optionsOf, SaveResultSchema, selectedOf, type Option } from '@shared/zod/common.dto'
import { JobItemSchema, JobSearchSchema } from '@shared/zod/settings/scheduled-tasks/jobs.dto'

export interface Job {
  id: string
  /** The description of the command, or the command itself. */
  command: string
  minutes: string
  hours: string
  description: string
}

/** The fields of the drawer, and no others: see `editorSlice`. */
export interface JobForm {
  enabled: boolean
  description: string
  command: string
  minutes: string
  hours: string
  days: string
  months: string
  weekdays: string
  /** One per line. */
  parameters: string
}

interface JobRecord {
  /** null for a new one. */
  id: string | null
  /** "cron", or the module that created the job. */
  origin: string
  /** Another module created it. */
  isForeign: boolean
  form: JobForm
  commands: Option[]
  /** The job's command when it is not among `commands`. */
  missingCommand: string | null
}

/** What a field has to match, and the message when it does not (models/OPNsense/Cron/Cron.xml). */
const rules: [field: keyof JobForm, pattern: RegExp, message: ParseKeys][] = [
  ['description', /^.{1,255}$/, 'settings.scheduled_tasks.fields.description.validation.length'],
  ['command', /./, 'settings.scheduled_tasks.fields.command.validation.required'],
  [
    'minutes',
    /^((\*|[1-5][0-9]|0[0-9]|[0-9])([,\-/]|$))+$/,
    'settings.scheduled_tasks.fields.minutes.validation.mask',
  ],
  [
    'hours',
    /^((\*|1[0-9]|2[0-3]|0[0-9]|[0-9])([,\-/]|$))+$/,
    'settings.scheduled_tasks.fields.hours.validation.mask',
  ],
  [
    'days',
    /^(((\*|[12][0-9]|0[1-9]|[1-9]|3[01])([,\-/]|$))+|L)$/,
    'settings.scheduled_tasks.fields.days.validation.mask',
  ],
  [
    'months',
    /^((\*|1[0-2]|0[1-9]|[1-9]|JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)([,\-/]|$))+$/,
    'settings.scheduled_tasks.fields.months.validation.mask',
  ],
  [
    'weekdays',
    /^((\*|[0-7])([,\-/]|$))+$/,
    'settings.scheduled_tasks.fields.weekdays.validation.mask',
  ],
  ['parameters', /^.{0,1023}$/s, 'settings.scheduled_tasks.fields.parameters.validation.length'],
]

const search = async () =>
  JobSearchSchema.parse(await postSearch('/cron/settings/search_jobs')).rows

const toWire = ({ enabled, ...fields }: JobForm) => ({ ...fields, enabled: enabled ? '1' : '0' })

/**
 * Cron jobs (OPNsense\Cron\Api\SettingsController).
 *
 * Upstream notes:
 * - `set_job` refuses a new command or parameters for a job of another module,
 *   but takes a new schedule. `del_job` refuses such a job as long as its
 *   command exists.
 * - The masks allow an unfinished list ("1,") and nonsense such as "30-10" or
 *   "*-*", which end up in the crontab.
 */
export const useJobsStore = defineStore('settings/jobs', () => {
  const list = listSlice<Job>({
    loadFailed: msg('settings.scheduled_tasks.errors.load'),
    async fetch() {
      return (await search()).map((row) => ({
        id: row.uuid,
        command: row['%command'] ?? row.command,
        minutes: row.minutes,
        hours: row.hours,
        description: row.description,
      }))
    },
  })

  const apply = applySlice({
    applied: 'settings.scheduled_tasks.apply.applied',
    id: 'apply:jobs',
    run: () => postJson('/cron/service/reconfigure'),
    storageKey: '10sense.settings.jobs.pending',
  })

  async function changed() {
    apply.mark()
    await list.load()
  }

  /** The command of a job when `get_job` does not tell: the firewall no longer has it. */
  async function findMissingCommand(id: string) {
    return (await search()).find(({ uuid }) => uuid === id)?.command ?? null
  }

  const editor = editorSlice<JobForm, JobRecord>({
    errors: {
      load: msg('settings.scheduled_tasks.errors.load_one'),
      save: msg('settings.scheduled_tasks.errors.save'),
      rejected: msg('settings.scheduled_tasks.errors.rejected'),
    },
    notify: {
      created: 'settings.scheduled_tasks.notify.created',
      saved: 'settings.scheduled_tasks.notify.saved',
    },
    prefix: 'job',
    async read(id) {
      const { job } = JobItemSchema.parse(
        id
          ? await getJson('/cron/settings/get_job/{uuid}', { uuid: id })
          : await getJson('/cron/settings/get_job')
      )
      const command = selectedOf(job.command)
      const missingCommand = id && !command ? await findMissingCommand(id) : null
      return {
        id: id ?? null,
        origin: job.origin,
        isForeign: job.origin !== 'cron',
        form: {
          enabled: job.enabled === '1',
          description: job.description,
          // Saved as it is, it passes: upstream checks only what has changed.
          command: missingCommand ?? command,
          minutes: job.minutes,
          hours: job.hours,
          days: job.days,
          months: job.months,
          weekdays: job.weekdays,
          parameters: job.parameters,
        },
        commands: optionsOf(job.command),
        missingCommand,
      }
    },
    check(form) {
      // Plain text, as the firewall's own validations are.
      const invalid = rules.filter(([field, pattern]) => !pattern.test(String(form[field])))
      return Object.fromEntries(invalid.map(([field, , message]) => [field, i18next.t(message)]))
    },
    write: ({ id }, form) =>
      id
        ? postJson('/cron/settings/set_job/{uuid}', { job: toWire(form) }, { uuid: id })
        : postJson('/cron/settings/add_job', { job: toWire(form) }),
    describe: (form) => form.description,
    onSaved: changed,
  })

  /** `name` is for the messages. */
  const removal = actionSlice<[id: string, name: string]>({
    failed: (_, name) => msg('settings.scheduled_tasks.errors.remove', { name }),
    done: (_, name) => msg('settings.scheduled_tasks.notify.removed', { name }),
    async run(uuid) {
      const { result } = SaveResultSchema.parse(
        await postJson('/cron/settings/del_job/{uuid}', {}, { uuid })
      )
      // Refused, and the answer gives no reason.
      if (result !== 'deleted') return []
      await changed()
    },
  })

  return { list, apply, editor, removal }
})
