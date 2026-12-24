import { defineStore } from 'pinia'
import { i18next } from '@shared/i18n'
import { getJson, postJson, postSearch, RECONFIGURE_TIMEOUT } from '@/lib/api'
import { schemaFields } from '@/lib/modelSchema'
import { actionSlice, applySlice, listSlice, modelCheck, modelEditorSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { SaveResultSchema, selectedOf } from '@shared/zod/common.dto'
import { JobItemSchema, JobSearchSchema } from '@shared/zod/settings/scheduled-tasks/jobs.dto'
import { jobModel } from '../models'

export interface Job {
  id: string
  /** The description of the command, or the command itself. */
  command: string
  minutes: string
  hours: string
  description: string
}

/** The module that created a job of the user's own. */
export const ownOrigin = 'cron'

const search = async () =>
  JobSearchSchema.parse(await postSearch('/cron/settings/search_jobs')).rows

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
    run: () =>
      postJson('/cron/service/reconfigure', {}, undefined, { timeout: RECONFIGURE_TIMEOUT }),
  })

  /** The commands that the firewall no longer has, by job: what `readJob` found. */
  const missing = new Map<string, string>()

  /** The command of a job when `get_job` does not tell: the firewall no longer has it. */
  async function findMissingCommand(id: string) {
    return (await search()).find(({ uuid }) => uuid === id)?.command ?? null
  }

  /**
   * `get_job`, with the command of a job that the firewall no longer has among
   * the options, chosen: it selects no option at all and does not tell what the
   * command was. Saved as it is, it passes: upstream checks only what has changed.
   */
  async function readJob(id?: string) {
    if (!id) return getJson('/cron/settings/get_job')
    const response = JobItemSchema.parse(
      await getJson('/cron/settings/get_job/{uuid}', { uuid: id })
    )
    const { job } = response
    missing.delete(id)
    if (selectedOf(job.command)) return response
    const command = await findMissingCommand(id)
    if (command === null) return response
    missing.set(id, command)
    const label = i18next.t('settings.scheduled_tasks.command_missing', { command })
    return {
      job: { ...job, command: { [command]: { value: label, selected: 1 }, ...job.command } },
    }
  }

  const check = modelCheck({ module: 'cron', controller: 'settings', path: 'jobs.job' })

  /**
   * The firewall's check, less its objection to the command that `readJob` found
   * missing: a save passes with it (see `readJob`), and the check, which looks at
   * the whole record, must not hold Save back for what a save lets through. Once
   * another command is chosen, the check speaks for it again.
   */
  async function verifyJob(id: string | null, body: Record<string, unknown>) {
    const answer = await check(id, body)
    const command = id === null ? undefined : missing.get(id)
    const posted = (body.job as { command?: string } | undefined)?.command
    if (command === undefined || posted !== command) return answer
    const { validations = {} } = answer as { validations?: Record<string, unknown> }
    const rest = Object.fromEntries(
      Object.entries(validations).filter(([key]) => key !== 'job.command')
    )
    return {
      ...(answer as object),
      result: Object.keys(rest).length ? 'failed' : 'ok',
      validations: rest,
    }
  }

  const editor = modelEditorSlice({
    fields: schemaFields(jobModel),
    verify: verifyJob,
    node: 'job',
    get: readJob,
    set: (id, body) =>
      id
        ? postJson('/cron/settings/set_job/{uuid}', body, { uuid: id })
        : postJson('/cron/settings/add_job', body),
    errors: {
      load: msg('settings.scheduled_tasks.errors.load_one'),
      save: msg('settings.scheduled_tasks.errors.save'),
      rejected: msg('settings.scheduled_tasks.errors.rejected'),
    },
    apply: apply,
    notify: {
      created: 'settings.scheduled_tasks.notify.created',
      saved: 'settings.scheduled_tasks.notify.saved',
    },
    describe: (form) => String(form.description ?? ''),
    onSaved: () => list.load(),
  })

  /** `name` is for the messages. */
  const removal = actionSlice<[id: string, name: string]>({
    apply: apply,
    failed: (_, name) => msg('settings.scheduled_tasks.errors.remove', { name }),
    done: (_, name) => msg('settings.scheduled_tasks.notify.removed', { name }),
    async run(uuid) {
      const { result } = SaveResultSchema.parse(
        await postJson('/cron/settings/del_job/{uuid}', {}, { uuid })
      )
      // Refused, and the answer gives no reason.
      if (result !== 'deleted') return []
      await list.load()
    },
  })

  return { list, apply, editor, removal }
})
