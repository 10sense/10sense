import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { schemaFields } from '@/lib/model/schema'
import { modelCheck, recordSlices } from '@/store/slices'
import { IPsecIPsecPreSharedKeysPreSharedKeyItem } from '@shared/api/generated/rules/ipsec'
import { msg } from '@shared/i18n/message'
import { PreSharedKeySearchSchema } from '@shared/zod/vpn/ipsec.dto'
import { preSharedKeyModel } from '../models'
import { useIpsecServiceStore } from './service'

export interface PreSharedKey {
  id: string
  ident: string
  remoteIdent: string
  /** The type's label: PSK or EAP. */
  keyType: string
  description: string
}

/** Pre-shared keys (PreSharedKeysController), by identity. */
export const usePreSharedKeysStore = defineStore('vpn/ipsec/preSharedKeys', () => {
  const { list, editor, removal } = recordSlices<PreSharedKey>({
    apply: () => useIpsecServiceStore().apply,
    list: {
      loadFailed: msg('vpn.ipsec_psk.errors.load'),
      async fetch() {
        const { rows } = PreSharedKeySearchSchema.parse(
          await getJson('/ipsec/pre_shared_keys/search_item')
        )
        // The rows carry the key too: only these are kept.
        return rows.map((row) => ({
          id: row.uuid,
          ident: row.ident,
          remoteIdent: row.remote_ident,
          keyType: row['%keyType'] || row.keyType,
          description: row.description,
        }))
      },
    },
    editor: {
      fields: schemaFields(preSharedKeyModel),
      verify: modelCheck({
        module: 'ipsec',
        controller: 'pre_shared_keys',
        path: 'preSharedKeys.preSharedKey',
      }),
      rules: IPsecIPsecPreSharedKeysPreSharedKeyItem,
      node: 'preSharedKey',
      get: (id) =>
        id
          ? getJson('/ipsec/pre_shared_keys/get_item/{uuid}', { uuid: id })
          : getJson('/ipsec/pre_shared_keys/get_item'),
      set: (id, body) =>
        id
          ? postJson('/ipsec/pre_shared_keys/set_item/{uuid}', body, { uuid: id })
          : postJson('/ipsec/pre_shared_keys/add_item', body),
      errors: {
        load: msg('vpn.ipsec_psk.errors.load_one'),
        save: msg('vpn.ipsec_psk.errors.save'),
        rejected: msg('vpn.ipsec_psk.errors.rejected'),
      },
      notify: {
        created: 'vpn.ipsec_psk.notify.created',
        saved: 'vpn.ipsec_psk.notify.saved',
      },
      describe: (form) => String(form.ident ?? ''),
    },
    remove: (uuid) => postJson('/ipsec/pre_shared_keys/del_item/{uuid}', {}, { uuid }),
    removeFailed: msg('vpn.ipsec_psk.errors.remove'),
    removed: (name) => msg('vpn.ipsec_psk.notify.removed', { name }),
  })

  return { list, editor, removal }
})
