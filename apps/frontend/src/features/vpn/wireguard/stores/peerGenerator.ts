import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { isAxiosError } from 'axios'
import { getJson, postJson } from '@/lib/api'
import { modelCheck } from '@/store/slices'
import type { FieldMessages } from '@/store/slices/editor'
import {
  fieldErrors,
  optionsOf,
  SaveResultSchema,
  selectedOf,
  type Option,
} from '@shared/zod/common.dto'
import { InterfacesInfoSchema } from '@shared/zod/interfaces/overview.dto'
import {
  RecordSchema,
  RecordSearchSchema,
  ServerInfoSchema,
  WireguardKeyPairSchema,
  WireguardPskSchema,
  type RecordValue,
} from '@shared/zod/vpn/record.dto'
import { msg, text as serverText, type Message } from '@shared/i18n/message'
import { failure } from '@/lib/apiErrors'
import { useInstancesStore } from './instances'
import { usePeersStore } from './peers'
import { useWireguardServiceStore } from './service'

// WireGuard's peer generator (upstream's dialogConfigBuilder.xml), covering two
// cases: a new device, which gets keys and a complete configuration made here,
// and an existing peer, which has its own keys and only needs a [Peer] block
// for this instance.
//
// Upstream notes:
// - Saving resets the form at once, so a private key that isn't stored is gone
//   before the configuration can be copied. Here it stays until closed.
// - Upstream has one form for both: pasting someone's public key leaves the
//   generated private key in the configuration, which then doesn't match.
// - The result of writing endpoint/DNS/allowed IPs back to the instance is
//   ignored upstream; here a rejection is shown.

export type PeerMode = 'device' | 'peer'

export interface PeerForm {
  instance: string
  name: string
  /** How the other side reaches this firewall. */
  endpointHost: string
  endpointPort: string
  pubkey: string
  privkey: string
  storePrivkey: boolean
  address: string
  psk: string
  /** New device: what it sends through the tunnel. */
  allowedIps: string
  keepalive: string
  peerDns: string
  /** Existing peer: their key, networks and endpoint, and what they reach here. */
  theirPubkey: string
  networks: string
  theirHost: string
  theirPort: string
  routedIps: string
  /** Existing peer: what this firewall accepts from them. */
  acceptedIps: string
}

export interface PeerGenerator {
  mode: PeerMode
  /** Showing a stored peer's configuration, nothing to save. */
  review: boolean
  saved: boolean
  instances: Option[]
  form: PeerForm
  /** What the chosen instance holds now. */
  server: {
    pubkey: string
    mtu: string
    /** The instance's listen port; empty means a random one. */
    port: string
    /** As pre-filled, to tell whether the user changed it. */
    endpoint: string
    peerDns: string
    allowedIps: string
  }
}

const emptyForm = (): PeerForm => ({
  instance: '',
  name: '',
  endpointHost: '',
  endpointPort: '',
  pubkey: '',
  privkey: '',
  storePrivkey: false,
  address: '',
  psk: '',
  allowedIps: '',
  keepalive: '',
  peerDns: '',
  theirPubkey: '',
  networks: '',
  theirHost: '',
  theirPort: '',
  routedIps: '',
  acceptedIps: '',
})

const emptyServer = () => ({
  pubkey: '',
  mtu: '',
  port: '',
  endpoint: '',
  peerDns: '',
  allowedIps: '',
})

/** "host:port", or nothing while either part is missing. */
export function endpointOf({ endpointHost, endpointPort }: PeerForm): string {
  if (!endpointHost || !endpointPort) return ''
  const host = endpointHost.includes(':') ? `[${endpointHost}]` : endpointHost
  return `${host}:${endpointPort}`
}

function splitEndpoint(endpoint: string): [host: string, port: string] {
  const parts = /^(?:\[(.+)\]|([^:]*)):(\d+)$/.exec(endpoint)
  return parts ? [parts[1] ?? parts[2]!, parts[3]!] : [endpoint, '']
}

/** The address others reach this firewall at, as far as it knows. */
async function wanAddress(): Promise<string> {
  try {
    const { rows } = InterfacesInfoSchema.parse(
      await getJson('/interfaces/overview/interfaces_info')
    )
    const wan = rows.find((row) => row.identifier === 'wan')
    return (wan?.addr4 || wan?.addr6 || '').split('/')[0]!
  } catch {
    // Only a pre-fill: the user can type it.
    return ''
  }
}

const text = (value: RecordValue | undefined) =>
  value === null || value === undefined
    ? ''
    : typeof value === 'object'
      ? selectedOf(value)
      : String(value)

/**
 * For a new device the whole configuration file; for an existing peer the
 * [Peer] block to add to theirs.
 */
export function buildPeerConfig({
  mode,
  form,
  server,
}: Pick<PeerGenerator, 'mode' | 'form' | 'server'>): string {
  const line = (key: string, value: string) => (value ? [`${key} = ${value}`] : [])
  const device = mode === 'device'
  const own = device
    ? [
        '[Interface]',
        ...line('PrivateKey', form.privkey),
        ...line('Address', form.address),
        ...line('DNS', form.peerDns),
        ...line('MTU', server.mtu),
        '',
      ]
    : []
  return [
    ...own,
    '[Peer]',
    `PublicKey = ${server.pubkey}`,
    ...line('PresharedKey', form.psk),
    ...line('Endpoint', endpointOf(form)),
    ...line('AllowedIPs', device ? form.allowedIps : form.routedIps),
    ...line('PersistentKeepalive', form.keepalive),
  ].join('\n')
}

const joinList = (...values: string[]) =>
  values
    .flatMap((v) => v.split(','))
    .map((v) => v.trim())
    .filter(Boolean)
    .join(',')

/** The peer as `add_client_builder` takes it. */
function builderBody({ form, mode }: Pick<PeerGenerator, 'form' | 'mode'>) {
  const device = mode === 'device'
  return {
    configbuilder: {
      enabled: '1',
      name: form.name,
      pubkey: device ? form.pubkey : form.theirPubkey.trim(),
      privkey: device && form.storePrivkey ? form.privkey : '',
      psk: form.psk,
      // The model's name for what this firewall accepts from the peer.
      tunneladdress: device ? form.address : form.acceptedIps,
      serveraddress: device ? '' : form.theirHost,
      serverport: device ? '' : form.theirPort,
      keepalive: form.keepalive,
      server: form.instance,
      endpoint: endpointOf(form),
    },
  }
}

/** The firewall's messages on the fields of the generator's form. */
function builderErrors<M>(errors: Record<string, M>, mode: PeerMode): Record<string, M> {
  const { tunneladdress, ...rest } = errors
  const field = mode === 'device' ? 'address' : 'acceptedIps'
  return tunneladdress === undefined ? rest : { ...rest, [field]: tunneladdress }
}

/** The peer's model (Client.xml), which `add_client_builder` saves it to. */
const verifyPeer = modelCheck({ module: 'wireguard', controller: 'client', path: 'clients.client' })

function peerGeneratorSlice(onSaved: () => Promise<void>) {
  const generator = ref<PeerGenerator | null>(null)
  const generatorOpen = ref(false)
  const generatorBusy = ref(false)
  const generatorError = ref<Message[] | null>(null)
  const generatorValidations = ref<Record<string, string>>({})
  const peerConfig = computed(() => (generator.value ? buildPeerConfig(generator.value) : ''))
  // Closing or reopening must not be overtaken by a slow earlier request.
  let session = 0

  async function readRecord(response: unknown, key: string) {
    return RecordSchema.parse((response as Record<string, unknown>)[key])
  }

  /** Sets the peer's address or networks; what is accepted from it follows. */
  function setTunnelAddresses(change: Partial<Pick<PeerForm, 'address' | 'networks'>>) {
    const form = generator.value?.form
    if (!form) return
    Object.assign(form, change)
    form.acceptedIps = joinList(form.address, form.networks)
  }

  async function generatePeerKeys() {
    const current = generator.value
    if (!current || current.review || current.saved) return
    try {
      const { pubkey, privkey } = WireguardKeyPairSchema.parse(
        await getJson('/wireguard/server/key_pair')
      )
      Object.assign(current.form, { pubkey, privkey })
    } catch (error) {
      generatorError.value = failure(error, msg('vpn.generator.errors.generate_keys'))
    }
  }

  async function generatePeerPsk() {
    const current = generator.value
    if (!current || current.review || current.saved) return
    try {
      current.form.psk = WireguardPskSchema.parse(await getJson('/wireguard/client/psk')).psk
    } catch (error) {
      generatorError.value = failure(error, msg('vpn.generator.errors.generate_key'))
    }
  }

  /** Reads what the chosen instance offers its peers. */
  async function selectInstance(id: string) {
    const current = generator.value
    if (!current) return
    current.form.instance = id
    current.server = emptyServer()
    if (!id) return
    try {
      const [response, search] = await Promise.all([
        getJson('/wireguard/client/get_server_info/{uuid}', { uuid: id }),
        getJson('/wireguard/server/search_server'),
      ])
      const info = ServerInfoSchema.parse(response)
      // An existing peer reaches at least the tunnel network.
      const row = RecordSearchSchema.parse(search).rows.find((r) => r.uuid === id)
      if (generator.value !== current || current.form.instance !== id) return
      const allowedIps = info.allowed_ips || '0.0.0.0/0,::/0'
      const port = String(row?.port ?? '')
      let [endpointHost, endpointPort] = splitEndpoint(info.endpoint)
      if (!endpointHost) endpointHost = await wanAddress()
      if (generator.value !== current || current.form.instance !== id) return
      endpointPort ||= port
      Object.assign(current.form, {
        endpointHost,
        endpointPort,
        peerDns: info.peer_dns,
        allowedIps,
        routedIps: String(row?.tunneladdress ?? ''),
      })
      current.server = {
        pubkey: info.pubkey,
        mtu: info.mtu,
        port,
        endpoint: endpointOf(current.form),
        peerDns: info.peer_dns,
        allowedIps,
      }
      if (!current.review) setTunnelAddresses({ address: info.address })
    } catch (error) {
      generatorError.value = failure(error, msg('vpn.generator.errors.read_instance'))
    }
  }

  async function open(load: () => Promise<PeerGenerator>) {
    const ticket = ++session
    generator.value = null
    generatorError.value = null
    generatorValidations.value = {}
    generatorOpen.value = true
    generatorBusy.value = true
    try {
      const loaded = await load()
      if (ticket !== session) return
      generator.value = loaded
      await selectInstance(loaded.form.instance)
    } catch (error) {
      if (ticket === session)
        generatorError.value = failure(error, msg('vpn.generator.errors.open'))
    } finally {
      if (ticket === session) generatorBusy.value = false
    }
  }

  function setMode(mode: PeerMode) {
    const current = generator.value
    if (!current || current.review || current.saved || current.mode === mode) return
    current.mode = mode
    generatorError.value = null
    generatorValidations.value = {}
  }

  /** A new peer, for `instance` when given. Keys are generated on request. */
  function openGenerator(instance?: string) {
    return open(async () => {
      const defaults = await getJson('/wireguard/client/get_client_builder')
      const record = await readRecord(defaults, 'configbuilder')
      const servers = record.servers
      const instances = servers && typeof servers === 'object' ? optionsOf(servers) : []
      return {
        mode: 'device',
        review: false,
        saved: false,
        instances,
        server: emptyServer(),
        form: {
          ...emptyForm(),
          instance: instance ?? (instances.length === 1 ? instances[0]!.value : ''),
        },
      }
    })
  }

  /** The configuration of a peer whose private key the firewall stores. */
  function openPeerConfig(peer: string) {
    return open(async () => {
      const record = await readRecord(
        await getJson('/wireguard/client/get_client/{uuid}', { uuid: peer }),
        'client'
      )
      const servers = record.servers
      const own = text(servers).split(',').filter(Boolean)
      const instances =
        servers && typeof servers === 'object'
          ? optionsOf(servers).filter((o) => own.includes(o.value))
          : []
      return {
        mode: 'device',
        review: true,
        saved: false,
        instances,
        server: emptyServer(),
        form: {
          ...emptyForm(),
          instance: own[0] ?? '',
          name: text(record.name),
          pubkey: text(record.pubkey),
          privkey: text(record.privkey),
          psk: text(record.psk),
          address: text(record.tunneladdress),
          keepalive: text(record.keepalive),
        },
      }
    })
  }

  async function saveGeneratedPeer() {
    const current = generator.value
    if (!current || current.review || current.saved) return
    const { form, server, mode } = current
    const device = mode === 'device'
    generatorBusy.value = true
    generatorError.value = null
    generatorValidations.value = {}
    try {
      const result = SaveResultSchema.parse(
        await postJson('/wireguard/client/add_client_builder', builderBody(current))
      )
      if (result.result !== 'saved') {
        generatorValidations.value = builderErrors(fieldErrors(result, 'configbuilder'), mode)
        if (Object.keys(generatorValidations.value).length === 0) {
          generatorError.value = [msg('vpn.generator.errors.rejected')]
        }
        return
      }
      current.saved = true

      // Remembered on the instance as defaults for the next peer. An untouched
      // pre-fill isn't: the WAN address may be dynamic.
      const endpoint = endpointOf(form)
      const defaults = {
        ...(endpoint !== server.endpoint ? { endpoint } : {}),
        ...(device ? { peer_dns: form.peerDns, allowed_ips: form.allowedIps } : {}),
      }
      const changed =
        endpoint !== server.endpoint ||
        (device && (form.peerDns !== server.peerDns || form.allowedIps !== server.allowedIps))
      if (changed && form.instance) {
        const update = SaveResultSchema.parse(
          await postJson(
            '/wireguard/server/set_server/{uuid}',
            { server: defaults },
            { uuid: form.instance }
          )
        )
        if (update.result !== 'saved') {
          const messages = Object.values(fieldErrors(update, 'server')).join(' ')
          generatorError.value = [
            msg('vpn.generator.errors.instance_not_updated'),
            ...(messages ? [serverText(messages)] : []),
          ]
        }
      }
      await onSaved()
    } catch (error) {
      generatorError.value = failure(error, msg('vpn.generator.errors.save'))
    } finally {
      generatorBusy.value = false
    }
  }

  /** Unable to check: saving remains the only check. */
  let canCheck = true

  /**
   * The firewall's check of the peer as it would be saved, without saving it
   * (os-10sense `model/validate`); null when it cannot tell.
   */
  async function checkPeer(): Promise<FieldMessages | null> {
    const current = generator.value
    if (!current || !canCheck) return null
    try {
      const answer = SaveResultSchema.parse(await verifyPeer(null, builderBody(current)))
      return builderErrors(fieldErrors(answer, 'configbuilder'), current.mode)
    } catch (error) {
      // A firewall without the plugin: stop asking it.
      if (isAxiosError(error) && error.response?.status === 404) canCheck = false
      return null
    }
  }

  function closeGenerator() {
    session++
    generatorOpen.value = false
    // Don't keep key material around.
    generator.value = null
    generatorBusy.value = false
  }

  return {
    generator,
    generatorOpen,
    generatorBusy,
    generatorError,
    generatorValidations,
    peerConfig,
    openGenerator,
    openPeerConfig,
    selectInstance,
    setMode,
    setTunnelAddresses,
    generatePeerKeys,
    generatePeerPsk,
    saveGeneratedPeer,
    checkPeer,
    closeGenerator,
  }
}

/** The peer generator, which the instance and peer lists host. */
export const usePeerGeneratorStore = defineStore('vpn/wireguard/peerGenerator', () =>
  peerGeneratorSlice(async () => {
    useWireguardServiceStore().apply.mark()
    await Promise.all([usePeersStore().list.load(), useInstancesStore().list.load()])
  })
)
