import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { schemaFields } from '@/lib/model/schema'
import { modelCheck } from '@/store/slices'
import { IPsecSwanctlLocalsLocalItem } from '@shared/api/generated/rules/ipsec'
import { msg } from '@shared/i18n/message'
import { AuthSearchSchema } from '@shared/zod/vpn/ipsec.dto'
import { localModel } from '../models'
import { toRound, type Round } from './rounds'
import { connectionPartSlices } from './connectionParts'

/** The rounds of this side's authentication of a connection (ConnectionsController `*Local`). */
export const useLocalsStore = defineStore('vpn/ipsec/locals', () =>
  connectionPartSlices<Round>({
    loadFailed: msg('vpn.ipsec_local.errors.load'),
    async fetch(connection) {
      const { rows } = AuthSearchSchema.parse(
        await getJson('/ipsec/connections/search_local', undefined, { connection })
      )
      return rows.map(toRound)
    },
    editor: {
      fields: schemaFields(localModel),
      verify: modelCheck({ module: 'ipsec', controller: 'connections', path: 'locals.local' }),
      rules: IPsecSwanctlLocalsLocalItem,
      node: 'local',
      get: (id, connection) =>
        id
          ? getJson('/ipsec/connections/get_local/{uuid}', { uuid: id })
          : getJson(
              '/ipsec/connections/get_local',
              undefined,
              connection ? { connection } : undefined
            ),
      set: (id, body) =>
        id
          ? postJson('/ipsec/connections/set_local/{uuid}', body, { uuid: id })
          : postJson('/ipsec/connections/add_local', body),
      errors: {
        load: msg('vpn.ipsec_local.errors.load_one'),
        save: msg('vpn.ipsec_local.errors.save'),
        rejected: msg('vpn.ipsec_local.errors.rejected'),
      },
      notify: {
        created: 'vpn.ipsec_local.notify.created',
        saved: 'vpn.ipsec_local.notify.saved',
      },
      describe: (form) => String(form.description ?? ''),
    },
    remove: (uuid) => postJson('/ipsec/connections/del_local/{uuid}', {}, { uuid }),
    removeFailed: msg('vpn.ipsec_local.errors.remove'),
    removed: (name) => msg('vpn.ipsec_local.notify.removed', { name }),
  })
)
