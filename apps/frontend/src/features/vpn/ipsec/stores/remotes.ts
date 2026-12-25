import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { schemaFields } from '@/lib/model/schema'
import { modelCheck } from '@/store/slices'
import { IPsecSwanctlRemotesRemoteItem } from '@shared/api/generated/rules/ipsec'
import { msg } from '@shared/i18n/message'
import { AuthSearchSchema } from '@shared/zod/vpn/ipsec.dto'
import { remoteModel } from '../models'
import { toRound, type Round } from './rounds'
import { connectionPartSlices } from './connectionParts'

/** The rounds of the other side's authentication of a connection (ConnectionsController `*Remote`). */
export const useRemotesStore = defineStore('vpn/ipsec/remotes', () =>
  connectionPartSlices<Round>({
    loadFailed: msg('vpn.ipsec_remote.errors.load'),
    async fetch(connection) {
      const { rows } = AuthSearchSchema.parse(
        await getJson('/ipsec/connections/search_remote', undefined, { connection })
      )
      return rows.map(toRound)
    },
    editor: {
      fields: schemaFields(remoteModel),
      verify: modelCheck({ module: 'ipsec', controller: 'connections', path: 'remotes.remote' }),
      rules: IPsecSwanctlRemotesRemoteItem,
      node: 'remote',
      get: (id, connection) =>
        id
          ? getJson('/ipsec/connections/get_remote/{uuid}', { uuid: id })
          : getJson(
              '/ipsec/connections/get_remote',
              undefined,
              connection ? { connection } : undefined
            ),
      set: (id, body) =>
        id
          ? postJson('/ipsec/connections/set_remote/{uuid}', body, { uuid: id })
          : postJson('/ipsec/connections/add_remote', body),
      errors: {
        load: msg('vpn.ipsec_remote.errors.load_one'),
        save: msg('vpn.ipsec_remote.errors.save'),
        rejected: msg('vpn.ipsec_remote.errors.rejected'),
      },
      notify: {
        created: 'vpn.ipsec_remote.notify.created',
        saved: 'vpn.ipsec_remote.notify.saved',
      },
      describe: (form) => String(form.description ?? ''),
    },
    remove: (uuid) => postJson('/ipsec/connections/del_remote/{uuid}', {}, { uuid }),
    removeFailed: msg('vpn.ipsec_remote.errors.remove'),
    removed: (name) => msg('vpn.ipsec_remote.notify.removed', { name }),
  })
)
