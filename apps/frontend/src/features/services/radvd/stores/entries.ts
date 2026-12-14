import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { actionSlice, listSlice, modelCheck, modelEditorSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { SaveResultSchema } from '@shared/zod/common.dto'
import {
  EntrySearchSchema,
  ToggleResultSchema,
  type EntrySearchRow,
} from '@shared/zod/services/radvd.dto'
import type { ModelValues } from '@/lib/modelForm'
import { schemaFields } from '@/lib/modelSchema'
import { entryModel } from '../models'
import { useRadvdServiceStore } from './service'

export interface Entry {
  id: string
  enabled: boolean
  /** The interface's key, e.g. `lan`, and its name. */
  interface: string
  interfaceName: string
  /** The mode's name, e.g. "Stateless". */
  mode: string
  /** Seconds between unsolicited advertisements. */
  minInterval: string
  maxInterval: string
}

function toEntry(row: EntrySearchRow): Entry {
  return {
    id: row.uuid,
    enabled: row.enabled === '1',
    interface: row.interface,
    interfaceName: row['%interface'] ?? row.interface,
    mode: row['%mode'] ?? row.mode,
    minInterval: row.MinRtrAdvInterval,
    maxInterval: row.MaxRtrAdvInterval,
  }
}

/**
 * The interfaces that send router advertisements (SettingsController
 * `*_entry`), each change pending until the daemon is reconfigured.
 */
export const useRadvdEntriesStore = defineStore('services/radvd/entries', () => {
  const service = useRadvdServiceStore()

  const list = listSlice<Entry>({
    loadFailed: msg('services.router_advertisements.entries.errors.load'),
    async fetch() {
      const { rows } = EntrySearchSchema.parse(await postSearch('/radvd/settings/search_entry'))
      return rows.map(toEntry)
    },
  })

  async function changed() {
    service.apply.mark()
    await list.load()
  }

  /** An entry by its interface's name; the record holds only the interface's key. */
  function entryName(form: ModelValues): string {
    const key = String(form.interface ?? '')
    return list.rows.find((row) => row.interface === key)?.interfaceName ?? key
  }

  const editor = modelEditorSlice({
    fields: schemaFields(entryModel),
    verify: modelCheck({ module: 'radvd', controller: 'settings', path: 'entries' }),
    node: 'entries',
    get: (id) =>
      id
        ? getJson('/radvd/settings/get_entry/{uuid}', { uuid: id })
        : getJson('/radvd/settings/get_entry'),
    set: (id, body) =>
      id
        ? postJson('/radvd/settings/set_entry/{uuid}', body, { uuid: id })
        : postJson('/radvd/settings/add_entry', body),
    errors: {
      load: msg('services.router_advertisements.entries.errors.load_one'),
      save: msg('services.router_advertisements.entries.errors.save'),
      rejected: msg('services.router_advertisements.entries.errors.rejected'),
    },
    notify: {
      created: 'services.router_advertisements.entries.notify.created',
      saved: 'services.router_advertisements.entries.notify.saved',
    },
    describe: entryName,
    onSaved: changed,
  })

  const removal = actionSlice<[id: string, name: string]>({
    failed: (_, name) => msg('services.router_advertisements.entries.errors.remove', { name }),
    done: (_, name) => msg('services.router_advertisements.entries.notify.removed', { name }),
    async run(uuid) {
      const response = await postJson('/radvd/settings/del_entry/{uuid}', {}, { uuid })
      if (SaveResultSchema.parse(response).result !== 'deleted') return []
      await changed()
    },
  })

  /** Turns an interface's advertisements on or off from the list, as upstream's row toggle. */
  const toggle = actionSlice<[id: string, enabled: boolean, name: string]>({
    failed: (_, enabled, name) =>
      enabled
        ? msg('services.router_advertisements.entries.errors.enable', { name })
        : msg('services.router_advertisements.entries.errors.disable', { name }),
    async run(uuid, enabled) {
      const response = await postJson(
        '/radvd/settings/toggle_entry/{uuid}/{enabled}',
        {},
        { uuid, enabled: enabled ? '1' : '0' }
      )
      if (ToggleResultSchema.parse(response).result === 'failed') return []
      await changed()
    },
  })

  return { list, editor, removal, toggle, entryName }
})
