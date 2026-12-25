import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { schemaFields } from '@/lib/model/schema'
import { modelCheck } from '@/store/slices'
import { IPsecSwanctlChildrenChildItem } from '@shared/api/generated/rules/ipsec'
import { msg } from '@shared/i18n/message'
import { ChildSearchSchema, type ChildSearchRow } from '@shared/zod/vpn/ipsec.dto'
import { childModel } from '../models'
import { connectionPartSlices } from './connectionParts'

export interface Child {
  id: string
  enabled: boolean
  description: string
  /** Comma-separated networks, as the firewall lists them. */
  localTs: string
  remoteTs: string
}

function toChild(row: ChildSearchRow): Child {
  return {
    id: row.uuid,
    enabled: row.enabled === '1',
    description: row.description,
    localTs: row.local_ts,
    remoteTs: row.remote_ts,
  }
}

/** The children (child SAs) of a connection (ConnectionsController `*Child`). */
export const useChildrenStore = defineStore('vpn/ipsec/children', () =>
  connectionPartSlices<Child>({
    loadFailed: msg('vpn.ipsec_child.errors.load'),
    async fetch(connection) {
      const { rows } = ChildSearchSchema.parse(
        await getJson('/ipsec/connections/search_child', undefined, { connection })
      )
      return rows.map(toChild)
    },
    editor: {
      fields: schemaFields(childModel),
      verify: modelCheck({ module: 'ipsec', controller: 'connections', path: 'children.child' }),
      rules: IPsecSwanctlChildrenChildItem,
      node: 'child',
      get: (id, connection) =>
        id
          ? getJson('/ipsec/connections/get_child/{uuid}', { uuid: id })
          : getJson(
              '/ipsec/connections/get_child',
              undefined,
              connection ? { connection } : undefined
            ),
      set: (id, body) =>
        id
          ? postJson('/ipsec/connections/set_child/{uuid}', body, { uuid: id })
          : postJson('/ipsec/connections/add_child', body),
      errors: {
        load: msg('vpn.ipsec_child.errors.load_one'),
        save: msg('vpn.ipsec_child.errors.save'),
        rejected: msg('vpn.ipsec_child.errors.rejected'),
      },
      notify: {
        created: 'vpn.ipsec_child.notify.created',
        saved: 'vpn.ipsec_child.notify.saved',
      },
      describe: (form) => String(form.description ?? ''),
    },
    remove: (uuid) => postJson('/ipsec/connections/del_child/{uuid}', {}, { uuid }),
    removeFailed: msg('vpn.ipsec_child.errors.remove'),
    removed: (name) => msg('vpn.ipsec_child.notify.removed', { name }),
  })
)
