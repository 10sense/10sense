import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { schemaFields } from '@/lib/model/schema'
import { applySlice, modelCheck, recordSlices } from '@/store/slices'
import { OpenVPNOpenVPNInstancesInstanceItem } from '@shared/api/generated/rules/openvpn'
import { msg } from '@shared/i18n/message'
import { InstanceSearchSchema, type InstanceSearchRow } from '@shared/zod/vpn/openvpn.dto'
import { OpenvpnKeySchema } from '@shared/zod/vpn/record.dto'
import { keySlice } from '../../keySlice'
import { instanceModel } from '../models'
import { openvpnSource } from '../../sources'

export interface Instance {
  id: string
  enabled: boolean
  description: string
  /** `server` or `client`, and its label. */
  role: string
  roleLabel: string
  proto: string
  port: string
}

function toInstance(row: InstanceSearchRow): Instance {
  return {
    id: row.uuid,
    enabled: row.enabled === '1',
    description: row.description,
    role: row.role,
    roleLabel: row['%role'] || row.role,
    proto: row['%proto'] || row.proto,
    port: row.port,
  }
}

/** OpenVPN instances (InstancesController): servers and clients. */
export const useInstancesStore = defineStore('vpn/openvpn/instances', () => {
  // Saved but not applied: one apply for the instances, overrides and static keys.
  const apply = applySlice(openvpnSource)

  const { list, editor, removal } = recordSlices<Instance>({
    apply: () => apply,
    list: {
      loadFailed: msg('vpn.openvpn_instance.errors.load'),
      async fetch() {
        const { rows } = InstanceSearchSchema.parse(await getJson('/openvpn/instances/search'))
        return rows.map(toInstance)
      },
    },
    editor: {
      fields: schemaFields(instanceModel),
      verify: modelCheck({
        module: 'openvpn',
        controller: 'instances',
        path: 'Instances.Instance',
      }),
      rules: OpenVPNOpenVPNInstancesInstanceItem,
      node: 'instance',
      get: (id) =>
        id
          ? getJson('/openvpn/instances/get/{uuid}', { uuid: id })
          : getJson('/openvpn/instances/get'),
      set: (id, body) =>
        id
          ? postJson('/openvpn/instances/set/{uuid}', body, { uuid: id })
          : // The firewall numbers a new instance (VPNIdField) only when its
            // `vpnid` comes empty; left out, the field is just missing.
            postJson('/openvpn/instances/add', {
              instance: { ...(body as { instance: object }).instance, vpnid: '' },
            }),
      errors: {
        load: msg('vpn.openvpn_instance.errors.load_one'),
        save: msg('vpn.openvpn_instance.errors.save'),
        rejected: msg('vpn.openvpn_instance.errors.rejected'),
      },
      notify: {
        created: 'vpn.openvpn_instance.notify.created',
        saved: 'vpn.openvpn_instance.notify.saved',
      },
      describe: (form) => String(form.description ?? ''),
    },
    remove: (uuid) => postJson('/openvpn/instances/del/{uuid}', {}, { uuid }),
    removeFailed: msg('vpn.openvpn_instance.errors.remove'),
    removed: (name) => msg('vpn.openvpn_instance.notify.removed', { name }),
  })

  /** A new secret for the server's authentication tokens. */
  const authToken = keySlice(async () =>
    OpenvpnKeySchema.parse(
      await getJson('/openvpn/instances/gen_key/{type}', { type: 'auth-token' })
    )
  )

  return { list, apply, editor, removal, authToken }
})
