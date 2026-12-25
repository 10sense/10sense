import { defineStore } from 'pinia'
import type { ModelRules } from '@shared/api/modelRules'
import { getJson, postJson, postSearch, RECONFIGURE_TIMEOUT } from '@/lib/api'
import { schemaFields, type ModelSchema } from '@/lib/model/schema'
import {
  actionSlice,
  applySlice,
  csvSlices,
  modelCheck,
  recordSlices,
  type ApplySlice,
} from '@/store/slices'
import {
  TrafficShaperTrafficShaperPipesPipeItem,
  TrafficShaperTrafficShaperQueuesQueueItem,
  TrafficShaperTrafficShaperRulesRuleItem,
} from '@shared/api/generated/rules/trafficshaper'
import { msg } from '@shared/i18n/message'
import {
  ShaperFlushSchema,
  ShaperSearchSchema,
  ShaperToggleSchema,
  type ShaperSearchRow,
} from '@shared/zod/firewall/shaper.dto'
import { pipeModel, queueModel, shaperRuleModel } from '../models'

/** A pipe, queue or rule as listed. */
export interface ShaperRecord {
  id: string
  enabled: boolean
  /** The fields as the firewall lists them: values, and option labels as `%<field>`. */
  fields: Readonly<Record<string, string>>
}

/** The value of a field as listed: an option's label rather than its value. */
export const shownValue = (record: ShaperRecord, key: string) =>
  record.fields[`%${key}`] || record.fields[key] || ''

const toRecord = ({ uuid, ...fields }: ShaperSearchRow): ShaperRecord => ({
  id: uuid,
  enabled: fields.enabled !== '0',
  fields,
})

const base = '/trafficshaper/settings'

interface Kind {
  /** As in the API's paths: `get_pipe`, `search_pipes`. */
  one: 'pipe' | 'queue' | 'rule'
  many: 'pipes' | 'queues' | 'rules'
  model: ModelSchema
  rules: ModelRules
  /** The field that names a record. */
  describe(form: Record<string, unknown>): string
}

/**
 * The records of one kind (pipes, queues or rules): their list and drawer, a
 * record's switch, waiting for the shaper's apply. `afterChange` reloads what
 * shows them: a queue lists its pipe, a rule its target.
 */
function shaperRecords(kind: Kind, apply: ApplySlice, afterChange: () => Promise<void>) {
  const { one, many } = kind
  const { list, editor, removal } = recordSlices<ShaperRecord>({
    apply: () => apply,
    list: {
      loadFailed: msg(`firewall.shaper.${many}.errors.load`),
      async fetch() {
        const { rows } = ShaperSearchSchema.parse(await postSearch(`${base}/search_${many}`))
        return rows.map(toRecord)
      },
    },
    editor: {
      fields: schemaFields(kind.model),
      rules: kind.rules,
      verify: modelCheck({
        module: 'trafficshaper',
        controller: 'settings',
        path: `${many}.${one}`,
      }),
      node: one,
      get: (id) =>
        id ? getJson(`${base}/get_${one}/{uuid}`, { uuid: id }) : getJson(`${base}/get_${one}`),
      set: (id, body) =>
        id
          ? postJson(`${base}/set_${one}/{uuid}`, body, { uuid: id })
          : postJson(`${base}/add_${one}`, body),
      errors: {
        load: msg(`firewall.shaper.${many}.errors.load_one`),
        save: msg(`firewall.shaper.${many}.errors.save`),
        rejected: msg(`firewall.shaper.${many}.errors.rejected`),
      },
      notify: {
        created: `firewall.shaper.${many}.notify.created`,
        saved: `firewall.shaper.${many}.notify.saved`,
      },
      describe: kind.describe,
    },
    remove: (uuid) => postJson(`${base}/del_${one}/{uuid}`, {}, { uuid }),
    removeFailed: msg(`firewall.shaper.${many}.errors.remove`),
    removed: (name) => msg(`firewall.shaper.${many}.notify.removed`, { name }),
    afterChange,
  })

  /** Turns a record on or off. */
  const toggle = actionSlice<[id: string, enabled: boolean]>({
    apply,
    failed: (_, enabled) =>
      msg(
        enabled ? `firewall.shaper.${many}.errors.enable` : `firewall.shaper.${many}.errors.disable`
      ),
    key: (id) => id,
    async run(id, enabled) {
      try {
        const { result } = ShaperToggleSchema.parse(
          await postJson(
            `${base}/toggle_${one}/{uuid}/{enabled}`,
            {},
            { uuid: id, enabled: enabled ? '1' : '0' }
          )
        )
        if (result === 'failed') return []
      } finally {
        await list.load()
      }
    },
  })

  return { list, editor, removal, toggle }
}

export type ShaperRecords = ReturnType<typeof shaperRecords>

/** A name for a record in a sentence: its description, else its number or sequence. */
const named = (key: 'number' | 'sequence') => (form: Record<string, unknown>) =>
  String(form.description || (form[key] ? `#${String(form[key])}` : ''))

/**
 * Upstream's Firewall › Shaper (TrafficShaper): pipes, the queues that share a
 * pipe, and the rules that send traffic to either. All three wait for one
 * apply (`service/reconfigure`); Reset (`service/flushreload`) flushes and
 * reloads all of ipfw.
 */
export const useShaperStore = defineStore('firewall/shaper', () => {
  // Saved but not applied: the shaper and ipfw are reloaded.
  const apply = applySlice({
    applied: 'firewall.shaper.applied',
    id: 'apply:shaper',
    run: () =>
      postJson('/trafficshaper/service/reconfigure', {}, undefined, {
        timeout: RECONFIGURE_TIMEOUT,
      }),
  })

  /** The lists shown so far, again: a change shows in the others' columns. */
  const reloadShown = async () => {
    await Promise.all(
      [pipes, queues, rules]
        .filter(({ list }) => list.loaded || list.error)
        .map(({ list }) => list.load())
    )
  }

  const pipes = shaperRecords(
    {
      one: 'pipe',
      many: 'pipes',
      model: pipeModel,
      rules: TrafficShaperTrafficShaperPipesPipeItem,
      describe: named('number'),
    },
    apply,
    () => reloadShown()
  )
  const queues = shaperRecords(
    {
      one: 'queue',
      many: 'queues',
      model: queueModel,
      rules: TrafficShaperTrafficShaperQueuesQueueItem,
      describe: named('number'),
    },
    apply,
    () => reloadShown()
  )
  const rules = shaperRecords(
    {
      one: 'rule',
      many: 'rules',
      model: shaperRuleModel,
      rules: TrafficShaperTrafficShaperRulesRuleItem,
      describe: named('sequence'),
    },
    apply,
    () => reloadShown()
  )

  /** Pipes and queues as CSV, and back (by uuid). Upstream has none for rules. */
  const pipesCsv = csvSlices({
    download: `${base}/download_pipes`,
    upload: `${base}/upload_pipes`,
    fallbackName: 'pipes.csv',
    exportFailed: msg('firewall.shaper.pipes.errors.export'),
    importFailed: msg('firewall.shaper.pipes.errors.import'),
    rowError: (row, message) => msg('firewall.shaper.import.row_error', { row, message }),
    imported: (counts) => msg('firewall.shaper.pipes.notify.imported', counts),
    reload: reloadShown,
    apply,
  })
  const queuesCsv = csvSlices({
    download: `${base}/download_queues`,
    upload: `${base}/upload_queues`,
    fallbackName: 'queues.csv',
    exportFailed: msg('firewall.shaper.queues.errors.export'),
    importFailed: msg('firewall.shaper.queues.errors.import'),
    rowError: (row, message) => msg('firewall.shaper.import.row_error', { row, message }),
    imported: (counts) => msg('firewall.shaper.queues.notify.imported', counts),
    reload: reloadShown,
    apply,
  })

  /**
   * Flushes all of ipfw and reloads the shaper and ipfw from their last
   * applied configuration: what waits for the apply still waits.
   */
  const reset = actionSlice<[]>({
    failed: msg('firewall.shaper.errors.reset'),
    done: msg('firewall.shaper.notify.reset'),
    async run() {
      const { status } = ShaperFlushSchema.parse(
        await postJson('/trafficshaper/service/flushreload')
      )
      // What its last step, `ipfw reload`, answered: "OK" when it went well.
      if (status.trim() !== 'OK') return [msg('firewall.shaper.errors.reset_status', { status })]
    },
  })

  return {
    apply,
    pipes: { ...pipes, ...pipesCsv },
    queues: { ...queues, ...queuesCsv },
    rules,
    reset,
  }
})
