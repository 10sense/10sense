import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { rendered, rendersAs } from '@/tests/messages'
import { useWireguardStatusStore } from '../wireguard'
import { useOpenvpnSessionsStore } from '../openvpnSessions'
import { useOpenvpnRoutesStore } from '../openvpnRoutes'
import { useIpsecSessionsStore } from '../ipsecSessions'
import { useIpsecLeasesStore } from '../ipsecLeases'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))

const NOW = Date.UTC(2026, 0, 1)

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset()
  vi.mocked(postJson).mockReset()
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
})
afterEach(() => {
  vi.useRealTimers()
})

describe('WireGuard status', () => {
  it('derives a peer’s state, handshake and counters', async () => {
    const { list } = useWireguardStatusStore()
    vi.mocked(getJson).mockResolvedValueOnce({
      rows: [
        {
          if: 'wg0',
          type: 'peer',
          'public-key': 'abc=',
          name: 'laptop',
          'allowed-ips': '10.0.0.2/32,fd00::2/128',
          'peer-status': 'stale',
          'latest-handshake-age': 7500,
          'transfer-tx': '2048',
        },
      ],
    })
    await list.load()

    const [peer] = list.rows
    expect(peer).toMatchObject({
      kind: 'peer',
      name: 'laptop',
      allowedIps: ['10.0.0.2/32', 'fd00::2/128'],
      handshake: NOW - 7_500_000,
      sent: 2048,
      received: null,
      status: { severity: 'warning', label: rendersAs('Stale') },
    })
  })

  it('names an instance sharing its public key with a peer, and keeps both', async () => {
    const { list } = useWireguardStatusStore()
    const shared = { if: 'wg1', 'public-key': 'abc=', name: 'phone', ifname: 'road' }
    vi.mocked(getJson).mockResolvedValueOnce({
      rows: [
        { ...shared, type: 'interface', status: 'up', endpoint: '17000' },
        { ...shared, type: 'peer', endpoint: '(none)', 'latest-handshake-age': null },
      ],
    })
    await list.load()

    const [instance, peer] = list.rows
    expect(instance).toMatchObject({ kind: 'instance', name: 'road', endpoint: '17000' })
    expect(rendered(instance!.status.label)).toBe('Online')
    expect(peer).toMatchObject({ kind: 'peer', name: 'phone', endpoint: '', handshake: null })
    expect(rendered(peer!.status.label)).toBe('Offline')
    expect(instance!.id).not.toBe(peer!.id)
  })
})

describe('OpenVPN status', () => {
  it('offers upstream’s actions and reads connection times', async () => {
    const { list } = useOpenvpnSessionsStore()
    vi.mocked(getJson).mockResolvedValueOnce({
      rows: [
        {
          id: 'a_192.0.2.1:5000',
          type: 'server',
          is_client: true,
          status: 'ok',
          connected_since__time_t_: '1700000000',
        },
        { id: 'b', type: 'server', status: 'ok' },
        { id: 'c', type: 'client', status: null, timestamp: 1700000100 },
      ],
    })
    await list.load()

    expect(list.rows.map((r) => r.actions)).toEqual([['kill'], ['restart', 'stop'], ['start']])
    expect(list.rows.map((r) => r.instance)).toEqual(['a', 'b', 'c'])
    expect(list.rows.map((r) => r.connectedAt)).toEqual([
      1_700_000_000_000,
      null,
      1_700_000_100_000,
    ])
    expect(list.rows.map((r) => rendered(r.status.label))).toEqual([
      'Connected',
      'Running',
      'Stopped',
    ])
  })

  it('takes "UNDEF" for no name, and an instance without a description as such', async () => {
    const { list } = useOpenvpnSessionsStore()
    vi.mocked(getJson).mockResolvedValue({
      rows: [
        {
          id: 'a_192.0.2.1:5000',
          type: 'server',
          is_client: true,
          common_name: 'laptop',
          username: 'UNDEF',
        },
      ],
    })
    await list.load()
    expect(list.rows[0]).toMatchObject({
      commonName: 'laptop',
      username: '',
      name: 'a',
      description: '',
    })
  })

  it('kills by address, then by common name, then reloads', async () => {
    const store = useOpenvpnSessionsStore()
    vi.mocked(getJson).mockResolvedValue({
      rows: [{ id: 'a_192.0.2.1:5000', type: 'server', is_client: true, common_name: 'alice' }],
    })
    await store.list.load()
    vi.mocked(postJson)
      .mockResolvedValueOnce({ status: 'not_found' })
      .mockResolvedValueOnce({ status: 'killed' })

    expect(await store.act.run(store.list.rows[0]!, 'kill')).toBe(true)

    expect(vi.mocked(postJson).mock.calls.map((c) => c[1])).toEqual([
      { server_id: 'a', session_id: '192.0.2.1:5000' },
      { server_id: 'a', session_id: 'alice' },
    ])
    expect(getJson).toHaveBeenCalledTimes(2)
  })

  it('restarts an instance by its id', async () => {
    const store = useOpenvpnSessionsStore()
    vi.mocked(getJson).mockResolvedValue({ rows: [{ id: 'b', type: 'server', status: 'ok' }] })
    await store.list.load()
    vi.mocked(postJson).mockResolvedValueOnce({ result: 'ok' })

    expect(await store.act.run(store.list.rows[0]!, 'restart')).toBe(true)
    expect(postJson).toHaveBeenCalledWith(
      '/openvpn/service/restart_service/{id}',
      {},
      { id: 'b' },
      { timeout: 60_000 }
    )
  })

  it('lists the routes', async () => {
    const { list } = useOpenvpnRoutesStore()
    vi.mocked(getJson).mockResolvedValueOnce({
      rows: [
        {
          id: 'a',
          type: 'server',
          virtual_address: '10.8.0.2C',
          real_address: '192.0.2.1:5000',
          last_ref__time_t_: '1700000000',
        },
      ],
    })
    await list.load()

    expect(list.rows[0]).toMatchObject({
      network: '10.8.0.2',
      lastReferencedAt: 1_700_000_000_000,
      type: rendersAs('Server'),
    })
  })
})

describe('IPsec status', () => {
  it('flags IKEv1, and reports a failed connect', async () => {
    const store = useIpsecSessionsStore()
    vi.mocked(getJson).mockResolvedValue({
      rows: [{ name: 'c1', connected: false, version: 'IKEv1/2', phase1desc: 'office' }],
    })
    await store.list.load()
    const [session] = store.list.rows
    expect(session).toMatchObject({ name: 'office', deprecated: true, bytesIn: null })

    vi.mocked(postJson).mockResolvedValueOnce({ result: 'failed' })
    expect(await store.act.run(session!, 'connect')).toBe(false)
    expect(postJson).toHaveBeenCalledWith(
      '/ipsec/sessions/connect/{id}',
      {},
      { id: 'c1' },
      { timeout: 60_000 }
    )
    expect(store.act.error?.map(rendered)).toEqual(['Could not connect it.'])
  })

  it('loads the child SAs of a connection', async () => {
    const store = useIpsecSessionsStore()
    vi.mocked(postJson).mockResolvedValueOnce({
      rows: [
        {
          name: 'c1-1',
          phase2desc: 'lan',
          'local-ts': '10.0.0.0/24 , 10.0.1.0/24',
          'install-time': 60,
        },
      ],
    })
    await store.children.load('c1')

    expect(postJson).toHaveBeenCalledWith('/ipsec/sessions/search_phase2', { id: 'c1' })
    expect(store.children.data).toMatchObject({
      connection: 'c1',
      rows: [
        {
          name: 'lan',
          localSubnets: ['10.0.0.0/24', '10.0.1.0/24'],
          remoteSubnets: [],
          installed: NOW - 60_000,
        },
      ],
    })
  })

  it('lists the leases, an offline one grey', async () => {
    const { list } = useIpsecLeasesStore()
    vi.mocked(getJson).mockResolvedValueOnce({
      rows: [{ pool: 'p', address: '10.9.0.1', online: false }],
    })
    await list.load()

    expect(list.rows[0]).toMatchObject({
      id: 'p:10.9.0.1',
      user: '',
      status: { severity: 'secondary' },
    })
  })
})
