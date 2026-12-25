import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { schemaFields } from '@/lib/model/schema'
import { modelCheck, recordSlices } from '@/store/slices'
import { WireguardServerServersServerItem } from '@shared/api/generated/rules/wireguard'
import { msg } from '@shared/i18n/message'
import { WireguardKeyPairSchema } from '@shared/zod/vpn/record.dto'
import { InstanceSearchSchema, type InstanceSearchRow } from '@shared/zod/vpn/wireguard.dto'
import { instanceModel } from '../models'
import { usePeersStore } from './peers'
import { keySlice } from '../../keySlice'
import { useWireguardServiceStore } from './service'

export interface Instance {
  id: string
  enabled: boolean
  name: string
  /** The device, e.g. `wg0`. */
  device: string
  pubkey: string
  /** Empty: a random port. */
  port: string
  mtu: string
  dns: string[]
  tunnelAddresses: string[]
}

const split = (value: string) => value.split(',').filter(Boolean)

function toInstance(row: InstanceSearchRow): Instance {
  return {
    id: row.uuid,
    enabled: row.enabled === '1',
    name: row.name,
    device: row.interface,
    pubkey: row.pubkey,
    port: row.port,
    mtu: row.mtu,
    dns: split(row.dns),
    tunnelAddresses: split(row.tunneladdress),
  }
}

/** WireGuard instances (ServerController, `*_server`): one wgX device each. */
export const useInstancesStore = defineStore('vpn/wireguard/instances', () => {
  const { list, editor, removal } = recordSlices<Instance>({
    apply: () => useWireguardServiceStore().apply,
    list: {
      loadFailed: msg('vpn.wireguard_instance.errors.load'),
      async fetch() {
        const { rows } = InstanceSearchSchema.parse(
          await getJson('/wireguard/server/search_server')
        )
        return rows.map(toInstance)
      },
    },
    editor: {
      fields: schemaFields(instanceModel),
      verify: modelCheck({ module: 'wireguard', controller: 'server', path: 'servers.server' }),
      rules: WireguardServerServersServerItem,
      node: 'server',
      get: (id) =>
        id
          ? getJson('/wireguard/server/get_server/{uuid}', { uuid: id })
          : getJson('/wireguard/server/get_server'),
      set: (id, body) =>
        id
          ? postJson('/wireguard/server/set_server/{uuid}', body, { uuid: id })
          : postJson('/wireguard/server/add_server', body),
      errors: {
        load: msg('vpn.wireguard_instance.errors.load_one'),
        save: msg('vpn.wireguard_instance.errors.save'),
        rejected: msg('vpn.wireguard_instance.errors.rejected'),
      },
      notify: {
        created: 'vpn.wireguard_instance.notify.created',
        saved: 'vpn.wireguard_instance.notify.saved',
      },
      describe: (form) => String(form.name ?? ''),
    },
    remove: (uuid) => postJson('/wireguard/server/del_server/{uuid}', {}, { uuid }),
    removeFailed: msg('vpn.wireguard_instance.errors.remove'),
    removed: (name) => msg('vpn.wireguard_instance.notify.removed', { name }),
    // The peers list their instances by name.
    // Annotated: the two stores refer to each other.
    afterChange: (): Promise<void> => usePeersStore().list.load(),
  })

  /** A new key pair for an instance (`wg genkey`). */
  const keyPair = keySlice(async () =>
    WireguardKeyPairSchema.parse(await getJson('/wireguard/server/key_pair'))
  )

  return { list, editor, removal, keyPair }
})
