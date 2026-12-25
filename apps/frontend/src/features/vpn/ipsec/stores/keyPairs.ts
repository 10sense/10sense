import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { schemaFields } from '@/lib/model/schema'
import { modelCheck, recordSlices } from '@/store/slices'
import { IPsecIPsecKeyPairsKeyPairItem } from '@shared/api/generated/rules/ipsec'
import { msg } from '@shared/i18n/message'
import { KeyPairSearchSchema } from '@shared/zod/vpn/ipsec.dto'
import { IpsecKeyPairSchema } from '@shared/zod/vpn/record.dto'
import { keySlice } from '../../keySlice'
import { keyPairModel } from '../models'
import { useIpsecServiceStore } from './service'

export interface KeyPair {
  id: string
  name: string
  /** The type's label: RSA or ECDSA. */
  keyType: string
  keySize: string
  keyFingerprint: string
}

/** Key pairs (KeyPairsController) for public key authentication. */
export const useKeyPairsStore = defineStore('vpn/ipsec/keyPairs', () => {
  const { list, editor, removal } = recordSlices<KeyPair>({
    apply: () => useIpsecServiceStore().apply,
    list: {
      loadFailed: msg('vpn.ipsec_key_pair.errors.load'),
      async fetch() {
        const { rows } = KeyPairSearchSchema.parse(await getJson('/ipsec/key_pairs/search_item'))
        // The rows carry the keys too: only these are kept.
        return rows.map((row) => ({
          id: row.uuid,
          name: row.name,
          keyType: row['%keyType'] || row.keyType,
          keySize: row.keySize,
          keyFingerprint: row.keyFingerprint,
        }))
      },
    },
    editor: {
      fields: schemaFields(keyPairModel),
      verify: modelCheck({ module: 'ipsec', controller: 'key_pairs', path: 'keyPairs.keyPair' }),
      rules: IPsecIPsecKeyPairsKeyPairItem,
      node: 'keyPair',
      get: (id) =>
        id
          ? getJson('/ipsec/key_pairs/get_item/{uuid}', { uuid: id })
          : getJson('/ipsec/key_pairs/get_item'),
      set: (id, body) =>
        id
          ? postJson('/ipsec/key_pairs/set_item/{uuid}', body, { uuid: id })
          : postJson('/ipsec/key_pairs/add_item', body),
      errors: {
        load: msg('vpn.ipsec_key_pair.errors.load_one'),
        save: msg('vpn.ipsec_key_pair.errors.save'),
        rejected: msg('vpn.ipsec_key_pair.errors.rejected'),
      },
      notify: {
        created: 'vpn.ipsec_key_pair.notify.created',
        saved: 'vpn.ipsec_key_pair.notify.saved',
      },
      describe: (form) => String(form.name ?? ''),
    },
    remove: (uuid) => postJson('/ipsec/key_pairs/del_item/{uuid}', {}, { uuid }),
    removeFailed: msg('vpn.ipsec_key_pair.errors.remove'),
    removed: (name) => msg('vpn.ipsec_key_pair.notify.removed', { name }),
  })

  /** A new key pair of a type and size (gen_key_pair). */
  const keyPair = keySlice(async (type: string, size: string) =>
    IpsecKeyPairSchema.parse(
      await getJson('/ipsec/key_pairs/gen_key_pair/{type}/{size}', { type, size })
    )
  )

  return { list, editor, removal, keyPair }
})
