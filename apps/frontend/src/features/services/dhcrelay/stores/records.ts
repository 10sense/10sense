import { actionSlice, listSlice, modelEditorSlice } from '@/store/slices'
import type { ListOptions, ModelEditorOptions } from '@/store/slices'
import type { Message } from '@shared/i18n/message'
import { SaveResultSchema } from '@shared/zod/common.dto'
import { useDhcRelayServiceStore } from './service'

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
 * `add_*`, `del_*`), each change left pending until the relays are
 * reconfigured. Call it inside a store's setup.
 */
export function recordSlices<Row>(options: RecordOptions<Row>) {
  const service = useDhcRelayServiceStore()

  const list = listSlice<Row>(options.list)

  /** After a change, which marks the source: the lists again. */
  const reload = () => Promise.all([list.load(), options.afterChange?.()]).then(() => undefined)

  const editor = modelEditorSlice({ ...options.editor, apply: service.apply, onSaved: reload })

  /** Upstream refuses to remove a destination a relay uses (safe delete). */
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
