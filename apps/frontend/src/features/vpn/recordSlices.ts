import { actionSlice, listSlice, modelEditorSlice } from '@/store/slices'
import type { ListOptions, ModelEditorOptions } from '@/store/slices'
import type { ApplySlice } from '@/store/slices'
import { msg, type Message } from '@shared/i18n/message'
import { SaveResultSchema } from '@shared/zod/common.dto'

export interface RecordOptions<Row> {
  /** The protocol's apply, which each change waits for. */
  apply: () => ApplySlice
  list: ListOptions<Row>
  editor: Omit<ModelEditorOptions, 'onSaved'>
  /** Posts `del_*` for the record. */
  remove(uuid: string): Promise<unknown>
  removeFailed: Message
  removed(name: string): Message
  /** After a change, besides reloading the list: e.g. reload what lists the records. */
  afterChange?(): Promise<void> | void
}

/**
 * A list of VPN records (`search*`, `get*`, `set*`, `add*`, `del*`), each
 * change waiting for the protocol's apply. Call it inside a store's setup.
 */
export function recordSlices<Row>(options: RecordOptions<Row>) {
  const apply = options.apply()

  const list = listSlice<Row>(options.list)

  async function changed() {
    apply.mark()
    await Promise.all([list.load(), options.afterChange?.()])
  }

  const editor = modelEditorSlice({ ...options.editor, onSaved: changed })

  const removal = actionSlice<[id: string, name: string]>({
    failed: options.removeFailed,
    done: (_, name) => options.removed(name),
    async run(uuid) {
      const { result } = SaveResultSchema.parse(await options.remove(uuid))
      if (result !== 'deleted') return []
      await changed()
    },
  })

  return { list, editor, removal, changed }
}

/** New key material, handed to `use` (e.g. to set it in the form); `args` choose the kind. */
export function keySlice<Key, Args extends unknown[] = []>(fetch: (...args: Args) => Promise<Key>) {
  return actionSlice<[use: (key: Key) => void, ...args: Args]>({
    failed: msg('vpn.generator.errors.generate_key'),
    async run(use, ...args) {
      use(await fetch(...args))
    },
  })
}
