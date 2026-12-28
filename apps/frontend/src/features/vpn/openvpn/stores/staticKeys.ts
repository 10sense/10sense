import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { schemaFields } from '@/lib/model/schema'
import { applySlice, modelCheck, recordSlices } from '@/store/slices'
import { OpenVPNOpenVPNStaticKeysStaticKeyItem } from '@shared/api/generated/rules/openvpn'
import { msg } from '@shared/i18n/message'
import { StaticKeySearchSchema } from '@shared/zod/vpn/openvpn.dto'
import { OpenvpnKeySchema } from '@shared/zod/vpn/record.dto'
import { keySlice } from '../../keySlice'
import { staticKeyModel } from '../models'
import { openvpnSource } from '../../sources'

export interface StaticKey {
  id: string
  description: string
  /** The mode's label, e.g. "crypt (Encrypt and authenticate all control channel packets)". */
  mode: string
}

/** What `gen_key` makes for each mode (upstream's instances.volt). */
const keyTypes: Record<string, string> = {
  auth: 'tls-auth',
  crypt: 'tls-crypt',
  'crypt-v2': 'tls-crypt-v2-server',
}

/** Static keys (InstancesController `*StaticKey`): tls-auth and tls-crypt keys. */
export const useStaticKeysStore = defineStore('vpn/openvpn/staticKeys', () => {
  // Saved but not applied: one apply for the instances, overrides and static keys.
  const apply = applySlice(openvpnSource)

  const { list, editor, removal } = recordSlices<StaticKey>({
    apply: () => apply,
    list: {
      loadFailed: msg('vpn.openvpn_static_key.errors.load'),
      async fetch() {
        const { rows } = StaticKeySearchSchema.parse(
          await getJson('/openvpn/instances/search_static_key')
        )
        // The rows carry the key too: only these are kept.
        return rows.map((row) => ({
          id: row.uuid,
          description: row.description,
          mode: row['%mode'] || row.mode,
        }))
      },
    },
    editor: {
      fields: schemaFields(staticKeyModel),
      verify: modelCheck({
        module: 'openvpn',
        controller: 'instances',
        path: 'StaticKeys.StaticKey',
      }),
      rules: OpenVPNOpenVPNStaticKeysStaticKeyItem,
      node: 'statickey',
      get: (id) =>
        id
          ? getJson('/openvpn/instances/get_static_key/{uuid}', { uuid: id })
          : getJson('/openvpn/instances/get_static_key'),
      set: (id, body) =>
        id
          ? postJson('/openvpn/instances/set_static_key/{uuid}', body, { uuid: id })
          : postJson('/openvpn/instances/add_static_key', body),
      errors: {
        load: msg('vpn.openvpn_static_key.errors.load_one'),
        save: msg('vpn.openvpn_static_key.errors.save'),
        rejected: msg('vpn.openvpn_static_key.errors.rejected'),
      },
      notify: {
        created: 'vpn.openvpn_static_key.notify.created',
        saved: 'vpn.openvpn_static_key.notify.saved',
      },
      describe: (form) => String(form.description ?? ''),
    },
    remove: (uuid) => postJson('/openvpn/instances/del_static_key/{uuid}', {}, { uuid }),
    removeFailed: msg('vpn.openvpn_static_key.errors.remove'),
    removed: (name) => msg('vpn.openvpn_static_key.notify.removed', { name }),
    // Instances offer the keys by name.
  })

  /** A new key for a mode. */
  const key = keySlice(async (mode: string) =>
    OpenvpnKeySchema.parse(
      await getJson('/openvpn/instances/gen_key/{type}', { type: keyTypes[mode] ?? 'tls-crypt' })
    )
  )

  return { list, apply, editor, removal, key }
})
