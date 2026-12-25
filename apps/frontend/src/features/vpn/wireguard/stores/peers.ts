import { defineStore } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { schemaFields } from '@/lib/model/schema'
import { modelCheck, recordSlices } from '@/store/slices'
import { WireguardClientClientsClientItem } from '@shared/api/generated/rules/wireguard'
import { msg } from '@shared/i18n/message'
import { WireguardPskSchema } from '@shared/zod/vpn/record.dto'
import { PeerSearchSchema, type PeerSearchRow } from '@shared/zod/vpn/wireguard.dto'
import { peerModel } from '../models'
import { useInstancesStore } from './instances'
import { keySlice } from '../../keySlice'
import { useWireguardServiceStore } from './service'

export interface Peer {
  id: string
  enabled: boolean
  name: string
  pubkey: string
  /** The firewall stores the peer's private key: its configuration can be shown again. */
  keyStored: boolean
  allowedIps: string[]
  endpointAddress: string
  endpointPort: string
  keepalive: string
  /** The ids of the instances it belongs to. */
  instances: string[]
  /** Their names, as the firewall lists them. */
  instanceNames: string
}

const split = (value: string) => value.split(',').filter(Boolean)

function toPeer(row: PeerSearchRow): Peer {
  return {
    id: row.uuid,
    enabled: row.enabled === '1',
    name: row.name,
    pubkey: row.pubkey,
    // Only the fact, never the key.
    keyStored: row.privkey !== '',
    allowedIps: split(row.tunneladdress),
    endpointAddress: row.serveraddress,
    endpointPort: row.serverport,
    keepalive: row.keepalive,
    instances: split(row.servers),
    instanceNames: row['%servers'] ?? row.servers,
  }
}

/** WireGuard peers (ClientController, `*_client`); each belongs to instances. */
export const usePeersStore = defineStore('vpn/wireguard/peers', () => {
  const { list, editor, removal } = recordSlices<Peer>({
    apply: () => useWireguardServiceStore().apply,
    list: {
      loadFailed: msg('vpn.wireguard_peer.errors.load'),
      async fetch() {
        const { rows } = PeerSearchSchema.parse(await getJson('/wireguard/client/search_client'))
        return rows.map(toPeer)
      },
    },
    editor: {
      fields: schemaFields(peerModel),
      verify: modelCheck({ module: 'wireguard', controller: 'client', path: 'clients.client' }),
      rules: WireguardClientClientsClientItem,
      node: 'client',
      get: (id) =>
        id
          ? getJson('/wireguard/client/get_client/{uuid}', { uuid: id })
          : getJson('/wireguard/client/get_client'),
      set: (id, body) =>
        id
          ? postJson('/wireguard/client/set_client/{uuid}', body, { uuid: id })
          : postJson('/wireguard/client/add_client', body),
      errors: {
        load: msg('vpn.wireguard_peer.errors.load_one'),
        save: msg('vpn.wireguard_peer.errors.save'),
        rejected: msg('vpn.wireguard_peer.errors.rejected'),
      },
      notify: {
        created: 'vpn.wireguard_peer.notify.created',
        saved: 'vpn.wireguard_peer.notify.saved',
      },
      describe: (form) => String(form.name ?? ''),
    },
    remove: (uuid) => postJson('/wireguard/client/del_client/{uuid}', {}, { uuid }),
    removeFailed: msg('vpn.wireguard_peer.errors.remove'),
    removed: (name) => msg('vpn.wireguard_peer.notify.removed', { name }),
    // Instances list their peers; removing a peer also takes it off them.
    // Annotated: the two stores refer to each other.
    afterChange: (): Promise<void> => useInstancesStore().list.load(),
  })

  /** A new pre-shared key (`wg genpsk`). */
  const psk = keySlice(async () => WireguardPskSchema.parse(await getJson('/wireguard/client/psk')))

  /** The peers of an instance. */
  const peersOf = (instance: string) => list.rows.filter((p) => p.instances.includes(instance))

  return { list, editor, removal, psk, peersOf }
})
