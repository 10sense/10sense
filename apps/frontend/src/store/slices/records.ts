import { SaveResultSchema } from '@shared/zod/common.dto'
import type { Message } from '@shared/i18n/message'
import { actionSlice } from './action'
import type { ApplySlice } from './apply'
import { listSlice, type ListOptions } from './list'
import { modelEditorSlice, type ModelEditorOptions } from './modelRecord'

export interface RecordOptions<Row> {
  /** The apply each change waits for; without it, a change is live once saved. */
  apply?: () => ApplySlice
  list: ListOptions<Row>
  editor: Omit<ModelEditorOptions, 'onSaved'>
  /** Posts `del_*` for the record. */
  remove(uuid: string): Promise<unknown>
  /** The sentence for a failed removal, which may name the record. */
  removeFailed: Message | ((name: string) => Message)
  removed(name: string): Message
  /** After a change, besides reloading the list: e.g. reload what lists the records. */
  afterChange?(): Promise<void> | void
}

/**
 * A list of model records (`search*`, `get*`, `set*`, `add*`, `del*`), each
 * change waiting for `apply` when there is one. Call it inside a store's setup.
 * `reload` is for the store's other actions that change the records (`toggleSlice`).
 */
export function recordSlices<Row>(options: RecordOptions<Row>) {
  const apply = options.apply?.()

  const list = listSlice<Row>(options.list)

  /** After a change, which marks the source: the lists again. */
  const reload = () => Promise.all([list.load(), options.afterChange?.()]).then(() => undefined)

  const editor = modelEditorSlice({ ...options.editor, apply, onSaved: reload })

  const removal = actionSlice<[id: string, name: string]>({
    apply,
    failed: (_, name) =>
      typeof options.removeFailed === 'function'
        ? options.removeFailed(name)
        : options.removeFailed,
    done: (_, name) => options.removed(name),
    async run(uuid) {
      const { result } = SaveResultSchema.parse(await options.remove(uuid))
      if (result !== 'deleted') return []
      await reload()
    },
  })

  return { list, editor, removal, reload }
}
