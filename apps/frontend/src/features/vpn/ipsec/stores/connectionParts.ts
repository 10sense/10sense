import { ref } from 'vue'
import type { ModelEditorOptions } from '@/store/slices'
import type { Message } from '@shared/i18n/message'
import { recordSlices, type RecordOptions } from '../../recordSlices'
import { useIpsecServiceStore } from './service'

export interface PartOptions<Row> extends Omit<RecordOptions<Row>, 'apply' | 'list' | 'editor'> {
  loadFailed: Message
  /** The parts of a connection (`search_*?connection=`). */
  fetch(connection: string): Promise<Row[]>
  editor: Omit<ModelEditorOptions, 'onSaved' | 'get'> & {
    /** `get_*`; with `connection`, a new part comes with it chosen. */
    get(id: string | undefined, connection: string | undefined): Promise<unknown>
  }
}

/**
 * The parts of one IPsec connection of a kind (authentication rounds or
 * children, ConnectionsController `*Local`, `*Remote`, `*Child`): those of the
 * connection last shown, and the drawer of one. Call it inside a store's setup.
 */
export function connectionPartSlices<Row>(options: PartOptions<Row>) {
  /** The connection whose parts are listed, and which a new part joins. */
  const connection = ref<string>()

  const { list, editor, removal } = recordSlices<Row>({
    ...options,
    apply: () => useIpsecServiceStore().apply,
    list: {
      loadFailed: options.loadFailed,
      fetch: () => (connection.value ? options.fetch(connection.value) : Promise.resolve([])),
    },
    editor: { ...options.editor, get: (id) => options.editor.get(id, connection.value) },
  })

  /** Lists the parts of `id`; a new part joins it. */
  function show(id: string) {
    if (connection.value !== id) list.rows = []
    connection.value = id
    return list.load()
  }

  return { connection, show, list, editor, removal }
}
