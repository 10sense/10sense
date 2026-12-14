import { beforeEach, describe, expect, it, vi } from 'vitest'
import { rendered, rendersAs } from '@/tests/messages'
import { createPinia, setActivePinia } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import {
  ConfigError,
  parseWireguardConfig,
  publicKeyOf,
  routesEverything,
} from '../../wireguardConfig'
import { useConfigImportStore } from '../configImport'
import { useWireguardServiceStore } from '../service'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))

// The key pair of RFC 7748, section 6.1.
const PRIVATE = 'dwdtCnMYpX08FsFyUbJmRd9ML4frwJkqsXf7pR25LCo='
const PUBLIC = 'hSDwCYkwp1R0i33ctD73Wg2/Og0mOBr066SpjqqbTmo='

const text = `
[Interface]
PrivateKey = ${PRIVATE}   # mine
address = 10.0.0.2
DNS = 10.0.0.1, corp.example
PostUp = true

[Peer]
PublicKey = server-pub
AllowedIPs = 0.0.0.0/0
AllowedIPs = ::/0
Endpoint = [2001:db8::1]:51820
PersistentKeepalive = 25
`

beforeEach(() => {
  // The pending flags are kept in localStorage.
  localStorage.clear()
  setActivePinia(createPinia())
  vi.mocked(getJson).mockImplementation(async (path) =>
    path === '/wireguard/server/get_server'
      ? { server: { instance: '1' } }
      : path === '/wireguard/client/get_client'
        ? { client: {} }
        : { rows: [] }
  )
  vi.mocked(postJson).mockReset()
})

describe('wireguard configuration import', () => {
  it('reads a wg-quick file and says what it leaves out', () => {
    const config = parseWireguardConfig(text)

    expect(config).toMatchObject({
      address: ['10.0.0.2/32'],
      dns: ['10.0.0.1'],
      ignored: [rendersAs('DNS search domain corp.example'), rendersAs('PostUp = true')],
      peers: [{ allowedIps: ['0.0.0.0/0', '::/0'], host: '2001:db8::1', port: '51820' }],
    })
    expect(routesEverything(config)).toBe(true)
    let reason: unknown
    try {
      parseWireguardConfig('[Peer]\nPublicKey = x')
    } catch (error) {
      reason = error instanceof ConfigError ? rendered(error.reason) : error
    }
    expect(reason).toBe('No PrivateKey in an [Interface] section.')
  })

  it('derives the public key', async () => {
    expect(await publicKeyOf(PRIVATE)).toBe(PUBLIC)
  })

  it('creates the instance, then its peer', async () => {
    const store = useConfigImportStore()
    vi.mocked(postJson)
      .mockResolvedValueOnce({ result: 'saved', uuid: 's1' })
      .mockResolvedValueOnce({ result: 'saved', uuid: 'c1' })

    expect(await store.importConfig('office', parseWireguardConfig(text), true)).toBe(true)

    expect(vi.mocked(postJson).mock.calls.map(([, body]) => body)).toMatchObject([
      { server: { instance: '1', name: 'office', pubkey: PUBLIC, disableroutes: '1' } },
      { client: { name: 'office-peer', servers: 's1', tunneladdress: '0.0.0.0/0,::/0' } },
    ])
    expect(useWireguardServiceStore().apply.pending).toBe(true)
  })

  it('removes the instance when a peer is rejected', async () => {
    const store = useConfigImportStore()
    vi.mocked(postJson)
      .mockResolvedValueOnce({ result: 'saved', uuid: 's1' })
      .mockResolvedValueOnce({ result: 'failed', validations: { 'client.pubkey': 'Bad key.' } })
      .mockResolvedValueOnce({ result: 'deleted' })

    expect(await store.importConfig('office', parseWireguardConfig(text), true)).toBe(false)

    expect(postJson).toHaveBeenLastCalledWith(
      '/wireguard/server/del_server/{uuid}',
      {},
      { uuid: 's1' }
    )
    expect(rendered(store.importError)).toContain('pubkey: Bad key.')
  })
})
