import { ref } from 'vue'
import { defineStore } from 'pinia'
import { getJson, postJson, type GetPath, type PostPath } from '@/lib/api'
import { fieldErrors, SaveResultSchema, selectedOf } from '@shared/zod/common.dto'
import { RecordSchema } from '@shared/zod/vpn/record.dto'
import { ConfigError, publicKeyOf, type ParsedConfig } from '../wireguardConfig'
import { msg, text, type Message } from '@shared/i18n/message'
import { failure } from '@/lib/apiErrors'
import { useInstancesStore } from './instances'
import { usePeersStore } from './peers'
import { useWireguardServiceStore } from './service'

// "Paste instance": creates a WireGuard instance and its peers from a wg-quick
// file. Upstream has no equivalent.

/** The firewall refused a record; `messages` is ready to show. */
class Rejected extends Error {
  constructor(readonly messages: Message[]) {
    super('rejected')
  }
}

/** The model defaults of a new record, in write form. */
async function defaultsOf(path: GetPath, key: string): Promise<Record<string, string>> {
  const response = (await getJson(path)) as Record<string, unknown>
  return Object.fromEntries(
    Object.entries(RecordSchema.parse(response[key])).map(([name, value]) => [
      name,
      value === null ? '' : typeof value === 'object' ? selectedOf(value) : String(value),
    ])
  )
}

async function add(path: PostPath, key: string, record: Record<string, string>): Promise<string> {
  const result = SaveResultSchema.parse(await postJson(path, { [key]: record }))
  if (result.result !== 'saved' || typeof result.uuid !== 'string') {
    const messages = Object.entries(fieldErrors(result, key)).map(([f, m]) => `${f}: ${m}`)
    throw new Rejected([
      key === 'server'
        ? msg('vpn.import.errors.rejected_instance')
        : msg('vpn.import.errors.rejected_peer', { name: record.name ?? '' }),
      ...(messages.length > 0 ? [text(messages.join(' '))] : []),
    ])
  }
  return result.uuid
}

function configImportSlice(onImported: () => Promise<void>) {
  const importing = ref(false)
  const importError = ref<Message[] | null>(null)

  /** True when everything was created; otherwise nothing is left behind. */
  async function importConfig(
    name: string,
    config: ParsedConfig,
    disableRoutes: boolean
  ): Promise<boolean> {
    importing.value = true
    importError.value = null
    const created: { path: PostPath; uuid: string }[] = []
    try {
      const [pubkey, serverDefaults, peerDefaults] = await Promise.all([
        publicKeyOf(config.privkey),
        defaultsOf('/wireguard/server/get_server', 'server'),
        defaultsOf('/wireguard/client/get_client', 'client'),
      ])
      const server = await add('/wireguard/server/add_server', 'server', {
        ...serverDefaults,
        enabled: '1',
        name,
        pubkey,
        privkey: config.privkey,
        port: config.port,
        mtu: config.mtu,
        dns: config.dns.join(','),
        tunneladdress: config.address.join(','),
        disableroutes: disableRoutes ? '1' : '0',
        peers: '',
      })
      created.push({ path: '/wireguard/server/del_server/{uuid}', uuid: server })

      for (const [i, peer] of config.peers.entries()) {
        const suffix = config.peers.length > 1 ? `-peer${i + 1}` : '-peer'
        const uuid = await add('/wireguard/client/add_client', 'client', {
          ...peerDefaults,
          enabled: '1',
          name: name.slice(0, 64 - suffix.length) + suffix,
          pubkey: peer.pubkey,
          psk: peer.psk,
          tunneladdress: peer.allowedIps.join(','),
          serveraddress: peer.host,
          serverport: peer.port,
          keepalive: peer.keepalive,
          servers: server,
        })
        created.push({ path: '/wireguard/client/del_client/{uuid}', uuid })
      }
      await onImported()
      return true
    } catch (error) {
      importError.value =
        error instanceof Rejected
          ? error.messages
          : error instanceof ConfigError
            ? [error.reason]
            : failure(error, msg('vpn.import.errors.import'))
      // Peers first, so that none is left pointing at a removed instance.
      for (const { path, uuid } of created.reverse()) {
        try {
          await postJson(path, {}, { uuid })
        } catch {
          importError.value = [
            ...(importError.value ?? []),
            msg('vpn.import.errors.cleanup_failed'),
          ]
        }
      }
      return false
    } finally {
      importing.value = false
    }
  }

  return { importing, importError, importConfig }
}

/** "Paste instance", on the instances' list. */
export const useConfigImportStore = defineStore('vpn/wireguard/configImport', () =>
  configImportSlice(async () => {
    useWireguardServiceStore().apply.mark()
    await Promise.all([useInstancesStore().list.load(), usePeersStore().list.load()])
  })
)
