import { ref } from 'vue'
import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { modelCheck, recordSlices } from '@/store/slices'
import { UnboundUnboundDnsblBlocklistItem } from '@shared/api/generated/rules/unbound'
import { msg } from '@shared/i18n/message'
import { BlocklistSearchSchema, type BlocklistSearchRow } from '@shared/zod/services/unbound.dto'
import type { ModelValues } from '@/lib/model/wire'
import { schemaFields } from '@/lib/model/schema'
import { blocklistModel } from '../models'
import { useUnboundServiceStore } from './service'

export interface Blocklist {
  id: string
  enabled: boolean
  /** The names of the lists it uses. */
  types: string
  sourceNets: string[]
  description: string
}

function toBlocklist(row: BlocklistSearchRow): Blocklist {
  const { uuid: id, description } = row
  return {
    id,
    enabled: row.enabled === '1',
    types: row['%type'] ?? row.type,
    sourceNets: row.source_nets.split(',').filter(Boolean),
    description,
  }
}

const name = (form: ModelValues) => String(form.description ?? '')

/** Blocklist policies (SettingsController, `*Dnsbl`); they apply with `service/dnsbl`. */
export const useUnboundBlocklistsStore = defineStore('services/unbound/blocklists', () => {
  const service = useUnboundServiceStore()

  const { list, editor, removal } = recordSlices<Blocklist>({
    apply: () => service.blocklists,
    list: {
      loadFailed: msg('services.unbound.blocklists.errors.load'),
      async fetch() {
        const { rows } = BlocklistSearchSchema.parse(
          await postSearch('/unbound/settings/search_dnsbl')
        )
        return rows.map(toBlocklist)
      },
    },
    editor: {
      fields: schemaFields(blocklistModel),
      node: 'blocklist',
      get: (id) =>
        id
          ? getJson('/unbound/settings/get_dnsbl/{uuid}', { uuid: id })
          : getJson('/unbound/settings/get_dnsbl'),
      set: (id, body) =>
        id
          ? postJson('/unbound/settings/set_dnsbl/{uuid}', body, { uuid: id })
          : postJson('/unbound/settings/add_dnsbl', body),
      verify: modelCheck({ module: 'unbound', controller: 'settings', path: 'dnsbl.blocklist' }),
      rules: UnboundUnboundDnsblBlocklistItem,
      errors: {
        load: msg('services.unbound.blocklists.errors.load_one'),
        save: msg('services.unbound.blocklists.errors.save'),
        rejected: msg('services.unbound.blocklists.errors.rejected'),
      },
      notify: {
        created: 'services.unbound.blocklists.notify.created',
        saved: 'services.unbound.blocklists.notify.saved',
      },
      describe: name,
    },
    remove: (uuid) => postJson('/unbound/settings/del_dnsbl/{uuid}', {}, { uuid }),
    removeFailed: (name) => msg('services.unbound.blocklists.errors.remove', { name }),
    removed: (name) => msg('services.unbound.blocklists.notify.removed', { name }),
  })

  /** The list has loaded since the page was opened, so its rows are not from an earlier visit. */
  const isCurrent = ref(false)
  let latest = 0
  /** Loads the list for the page, when it is opened and on Retry. */
  async function load() {
    const call = ++latest
    isCurrent.value = false
    await list.load()
    // Not for a load that a newer one, of a later visit, has taken over from.
    if (call === latest) isCurrent.value = list.error === null
  }

  return { list, load, isCurrent, editor, removal }
})
