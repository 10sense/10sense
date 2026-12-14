import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { usePeerGeneratorStore } from '../peerGenerator'
import { useWireguardServiceStore } from '../service'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))

const answers: Record<string, unknown> = {
  '/wireguard/client/get_client_builder': {
    configbuilder: { servers: { s1: { value: 'wg', selected: 0 } } },
  },
  '/wireguard/server/key_pair': { status: 'ok', pubkey: 'pub', privkey: 'priv' },
  '/wireguard/client/psk': { status: 'ok', psk: 'psk' },
  '/wireguard/client/get_server_info/{uuid}': {
    status: 'ok',
    endpoint: '',
    peer_dns: '',
    allowed_ips: '',
    mtu: '1420',
    pubkey: 'server-pub',
    address: '10.0.0.2/32',
  },
  '/wireguard/client/search_client': { rows: [] },
  '/wireguard/server/search_server': {
    rows: [{ uuid: 's1', tunneladdress: '10.0.0.1/24', port: '51820' }],
  },
  '/interfaces/overview/interfaces_info': {
    rows: [{ identifier: 'wan', description: 'WAN', device: 'em0', addr4: '203.0.113.5/24' }],
  },
}

beforeEach(() => {
  // The pending flags are kept in localStorage.
  localStorage.clear()
  setActivePinia(createPinia())
  vi.mocked(getJson).mockImplementation(async (path) => answers[path])
  vi.mocked(postJson).mockReset()
})

describe('wireguard peer generator', () => {
  it('builds the configuration from the only instance', async () => {
    const store = usePeerGeneratorStore()
    await store.openGenerator()
    expect(store.generator?.form).toMatchObject({ privkey: '', pubkey: '', psk: '' })
    await store.generatePeerKeys()
    await store.generatePeerPsk()

    expect(store.peerConfig).toBe(
      [
        '[Interface]',
        'PrivateKey = priv',
        'Address = 10.0.0.2/32',
        'MTU = 1420',
        '',
        '[Peer]',
        'PublicKey = server-pub',
        'PresharedKey = psk',
        'Endpoint = 203.0.113.5:51820',
        'AllowedIPs = 0.0.0.0/0,::/0',
      ].join('\n')
    )
  })

  it('stores the private key only on request and updates a changed instance', async () => {
    const store = usePeerGeneratorStore()
    await store.openGenerator()
    store.generator!.form.endpointHost = 'vpn.example.com'
    vi.mocked(postJson)
      .mockResolvedValueOnce({ result: 'saved' })
      .mockResolvedValueOnce({ result: 'saved' })

    await store.saveGeneratedPeer()

    const [[, peer], [path, server]] = vi.mocked(postJson).mock.calls as [
      [string, unknown],
      [string, unknown],
    ]
    expect(peer).toMatchObject({
      configbuilder: { privkey: '', tunneladdress: '10.0.0.2/32', server: 's1' },
    })
    expect(path).toBe('/wireguard/server/set_server/{uuid}')
    expect(server).toMatchObject({ server: { endpoint: 'vpn.example.com:51820' } })
    expect(store.generator?.saved).toBe(true)
    expect(useWireguardServiceStore().apply.pending).toBe(true)
  })

  it('shows the address error on the address field', async () => {
    const store = usePeerGeneratorStore()
    await store.openGenerator()
    vi.mocked(postJson).mockResolvedValueOnce({
      result: 'failed',
      validations: { 'configbuilder.tunneladdress': 'A value is required.' },
    })

    await store.saveGeneratedPeer()

    expect(store.generatorValidations).toEqual({ address: 'A value is required.' })
    expect(store.generator?.saved).toBe(false)
  })

  it('gives an existing peer only a [Peer] block and stores no private key', async () => {
    const store = usePeerGeneratorStore()
    await store.openGenerator()
    store.setMode('peer')
    store.setTunnelAddresses({ networks: '192.168.50.0/24' })
    expect(store.generator!.form.acceptedIps).toBe('10.0.0.2/32,192.168.50.0/24')
    Object.assign(store.generator!.form, {
      theirPubkey: 'their-pub',
      theirHost: 'remote.example.com',
      theirPort: '51820',
      storePrivkey: true,
    })

    await store.generatePeerPsk()
    expect(store.peerConfig).toBe(
      [
        '[Peer]',
        'PublicKey = server-pub',
        'PresharedKey = psk',
        'Endpoint = 203.0.113.5:51820',
        'AllowedIPs = 10.0.0.1/24',
      ].join('\n')
    )

    vi.mocked(postJson).mockResolvedValueOnce({ result: 'saved' })
    await store.saveGeneratedPeer()

    expect(postJson).toHaveBeenCalledTimes(1)
    expect(vi.mocked(postJson).mock.calls[0]![1]).toMatchObject({
      configbuilder: {
        pubkey: 'their-pub',
        privkey: '',
        tunneladdress: '10.0.0.2/32,192.168.50.0/24',
        serveraddress: 'remote.example.com',
        serverport: '51820',
      },
    })
  })
})
