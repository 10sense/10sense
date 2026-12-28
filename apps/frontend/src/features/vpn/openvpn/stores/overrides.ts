import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { schemaFields } from '@/lib/model/schema'
import { applySlice, modelCheck, recordSlices } from '@/store/slices'
import { OpenVPNOpenVPNOverwritesOverwriteItem } from '@shared/api/generated/rules/openvpn'
import { msg } from '@shared/i18n/message'
import { OverrideSearchSchema, type OverrideSearchRow } from '@shared/zod/vpn/openvpn.dto'
import { overrideModel } from '../models'
import { openvpnSource } from '../../sources'

export interface Override {
  id: string
  enabled: boolean
  commonName: string
  description: string
  /** The IPv4 tunnel network. */
  tunnelNetwork: string
}

function toOverride(row: OverrideSearchRow): Override {
  return {
    id: row.uuid,
    enabled: row.enabled === '1',
    commonName: row.common_name,
    description: row.description,
    tunnelNetwork: row.tunnel_network,
  }
}

/** Client specific overrides (ClientOverwritesController): settings pushed to one client. */
export const useOverridesStore = defineStore('vpn/openvpn/overrides', () => {
  // Saved but not applied: one apply for the instances, overrides and static keys.
  const apply = applySlice(openvpnSource)

  const { list, editor, removal } = recordSlices<Override>({
    apply: () => apply,
    list: {
      loadFailed: msg('vpn.openvpn_override.errors.load'),
      async fetch() {
        const { rows } = OverrideSearchSchema.parse(
          await getJson('/openvpn/client_overwrites/search')
        )
        return rows.map(toOverride)
      },
    },
    editor: {
      fields: schemaFields(overrideModel),
      verify: modelCheck({
        module: 'openvpn',
        controller: 'client_overwrites',
        path: 'Overwrites.Overwrite',
      }),
      rules: OpenVPNOpenVPNOverwritesOverwriteItem,
      node: 'cso',
      get: (id) =>
        id
          ? getJson('/openvpn/client_overwrites/get/{uuid}', { uuid: id })
          : getJson('/openvpn/client_overwrites/get'),
      set: (id, body) =>
        id
          ? postJson('/openvpn/client_overwrites/set/{uuid}', body, { uuid: id })
          : postJson('/openvpn/client_overwrites/add', body),
      errors: {
        load: msg('vpn.openvpn_override.errors.load_one'),
        save: msg('vpn.openvpn_override.errors.save'),
        rejected: msg('vpn.openvpn_override.errors.rejected'),
      },
      notify: {
        created: 'vpn.openvpn_override.notify.created',
        saved: 'vpn.openvpn_override.notify.saved',
      },
      describe: (form) => String(form.common_name ?? ''),
    },
    remove: (uuid) => postJson('/openvpn/client_overwrites/del/{uuid}', {}, { uuid }),
    removeFailed: msg('vpn.openvpn_override.errors.remove'),
    removed: (name) => msg('vpn.openvpn_override.notify.removed', { name }),
  })

  return { list, apply, editor, removal }
})
