import { actionSlice, listSlice, modelEditorSlice } from '@/store/slices'
import type { ApplySlice, ListOptions, ModelEditorOptions } from '@/store/slices'
import type { Message } from '@shared/i18n/message'
import { SaveResultSchema } from '@shared/zod/common.dto'
import { ToggleResultSchema } from '@shared/zod/services/monit.dto'
import { postJson } from '@/lib/api'
import { useMonitServiceStore } from './service'

export interface RecordOptions<Row> {
  list: ListOptions<Row>
  editor: Omit<ModelEditorOptions, 'onSaved'>
  /** Posts `del_*` for the record. */
  remove(uuid: string): Promise<unknown>
  removeFailed(name: string): Message
  removed(name: string): Message
  /** After a change, besides reloading the list: e.g. reload what lists the records. */
  afterChange?(): Promise<void> | void
}

/**
 * A list of records of SettingsController (`search_*`, `get_*`, `set_*`,
 * `add_*`, `del_*`), each change left pending until Monit applies it. Call
 * it inside a store's setup.
 */
export function recordSlices<Row>(options: RecordOptions<Row>) {
  const service = useMonitServiceStore()

  const list = listSlice<Row>(options.list)

  /** After a change, which marks the source: the lists again. */
  const reload = () => Promise.all([list.load(), options.afterChange?.()]).then(() => undefined)

  const editor = modelEditorSlice({ ...options.editor, apply: service.apply, onSaved: reload })

  const removal = actionSlice<[id: string, name: string]>({
    apply: service.apply,
    failed: (_, name) => options.removeFailed(name),
    done: (_, name) => options.removed(name),
    async run(uuid) {
      const { result } = SaveResultSchema.parse(await options.remove(uuid))
      if (result !== 'deleted') return []
      await reload()
    },
  })

  return { list, editor, removal, apply: service.apply, reload }
}

/**
 * Turns a record on or off from its list, as upstream's row toggle
 * (`toggle_*`); waits for an apply.
 */
export function toggleSlice(
  endpoint:
    | '/monit/settings/toggle_service/{uuid}/{enabled}'
    | '/monit/settings/toggle_alert/{uuid}/{enabled}',
  messages: { enable(name: string): Message; disable(name: string): Message },
  apply: ApplySlice,
  reload: () => Promise<unknown>
) {
  return actionSlice<[id: string, enabled: boolean, name: string]>({
    apply,
    failed: (_, enabled, name) => (enabled ? messages.enable(name) : messages.disable(name)),
    async run(uuid, enabled) {
      const response = await postJson(endpoint, {}, { uuid, enabled: enabled ? '1' : '0' })
      if (ToggleResultSchema.parse(response).result === 'failed') return []
      await reload()
    },
  })
}
