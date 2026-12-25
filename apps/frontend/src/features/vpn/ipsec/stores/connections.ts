import { ref } from 'vue'
import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { schemaFields } from '@/lib/model/schema'
import { modelCheck, recordSlices } from '@/store/slices'
import { IPsecSwanctlConnectionsConnectionItem } from '@shared/api/generated/rules/ipsec'
import { msg } from '@shared/i18n/message'
import { SaveResultSchema } from '@shared/zod/common.dto'
import { ConnectionSearchSchema, type ConnectionSearchRow } from '@shared/zod/vpn/ipsec.dto'
import { connectionModel } from '../models'
import { useIpsecServiceStore } from './service'

export interface Connection {
  id: string
  enabled: boolean
  description: string
  /** Comma-separated, as the firewall lists them. */
  localAddrs: string
  remoteAddrs: string
  /** The IKE version's label, e.g. "IKEv2". */
  version: string
}

function toConnection(row: ConnectionSearchRow): Connection {
  return {
    id: row.uuid,
    enabled: row.enabled === '1',
    description: row.description,
    localAddrs: row.local_addrs,
    remoteAddrs: row.remote_addrs,
    version: row['%version'] || row.version,
  }
}

/**
 * IPsec connections (ConnectionsController `*Connection`). Removing one
 * removes its authentication rounds and children too, on the firewall.
 */
export const useConnectionsStore = defineStore('vpn/ipsec/connections', () => {
  /** The id of the connection added last: its parts are added in its drawer. */
  const created = ref<string | null>(null)

  const { list, editor, removal } = recordSlices<Connection>({
    apply: () => useIpsecServiceStore().apply,
    list: {
      loadFailed: msg('vpn.ipsec_connection.errors.load'),
      async fetch() {
        const { rows } = ConnectionSearchSchema.parse(
          await getJson('/ipsec/connections/search_connection')
        )
        return rows.map(toConnection)
      },
    },
    editor: {
      fields: schemaFields(connectionModel),
      verify: modelCheck({
        module: 'ipsec',
        controller: 'connections',
        path: 'Connections.Connection',
      }),
      rules: IPsecSwanctlConnectionsConnectionItem,
      node: 'connection',
      // get_connection also gives `uuid` and `org_uuid`, for upstream's copy;
      // only the model's fields are read, so add_connection numbers a new one.
      get: (id) =>
        id
          ? getJson('/ipsec/connections/get_connection/{uuid}', { uuid: id })
          : getJson('/ipsec/connections/get_connection'),
      async set(id, body) {
        if (id) return postJson('/ipsec/connections/set_connection/{uuid}', body, { uuid: id })
        const answer = await postJson('/ipsec/connections/add_connection', body)
        const { uuid } = SaveResultSchema.parse(answer)
        created.value = typeof uuid === 'string' ? uuid : null
        return answer
      },
      errors: {
        load: msg('vpn.ipsec_connection.errors.load_one'),
        save: msg('vpn.ipsec_connection.errors.save'),
        rejected: msg('vpn.ipsec_connection.errors.rejected'),
      },
      notify: {
        created: 'vpn.ipsec_connection.notify.created',
        saved: 'vpn.ipsec_connection.notify.saved',
      },
      describe: (form) => String(form.description ?? ''),
    },
    remove: (uuid) => postJson('/ipsec/connections/del_connection/{uuid}', {}, { uuid }),
    removeFailed: msg('vpn.ipsec_connection.errors.remove'),
    removed: (name) => msg('vpn.ipsec_connection.notify.removed', { name }),
  })

  return { list, editor, removal, created }
})
