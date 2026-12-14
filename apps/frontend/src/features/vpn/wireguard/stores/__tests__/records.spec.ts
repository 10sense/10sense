import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const api = vi.hoisted(() => ({ getJson: vi.fn(), postJson: vi.fn() }))
vi.mock('@/lib/api', () => api)

import { useInstancesStore } from '../instances'
import { usePeersStore } from '../peers'
import { useWireguardServiceStore } from '../service'

const peerRow = {
  uuid: 'p1',
  enabled: '0',
  name: 'laptop',
  pubkey: 'pub',
  privkey: 'secret',
  tunneladdress: '10.0.0.2/32,fd00::2/128',
  serveraddress: '',
  serverport: '',
  keepalive: '25',
  servers: 's1,s2',
  '%servers': 'wg0, wg1',
}

describe('WireGuard stores', () => {
  beforeEach(() => {
    // The pending flags are kept in localStorage.
    localStorage.clear()
    setActivePinia(createPinia())
    vi.resetAllMocks()
  })

  it('keeps whether a peer’s private key is stored, never the key', async () => {
    api.getJson.mockResolvedValue({ rows: [peerRow] })
    const peers = usePeersStore()
    await peers.list.load()
    expect(peers.list.rows).toEqual([
      {
        id: 'p1',
        enabled: false,
        name: 'laptop',
        pubkey: 'pub',
        keyStored: true,
        allowedIps: ['10.0.0.2/32', 'fd00::2/128'],
        endpointAddress: '',
        endpointPort: '',
        keepalive: '25',
        instances: ['s1', 's2'],
        instanceNames: 'wg0, wg1',
      },
    ])
    expect(JSON.stringify(peers.list.rows)).not.toContain('secret')
    expect(peers.peersOf('s2').map((p) => p.id)).toEqual(['p1'])
    expect(peers.peersOf('s3')).toEqual([])
  })

  it('reads an instance’s device and lists', async () => {
    api.getJson.mockResolvedValue({
      rows: [
        {
          uuid: 's1',
          enabled: '1',
          name: 'home',
          interface: 'wg0',
          pubkey: 'pub',
          privkey: 'secret',
          port: '51820',
          mtu: '',
          dns: '',
          tunneladdress: '10.0.0.1/24',
        },
      ],
    })
    const { list } = useInstancesStore()
    await list.load()
    expect(list.rows).toEqual([
      {
        id: 's1',
        enabled: true,
        name: 'home',
        device: 'wg0',
        pubkey: 'pub',
        port: '51820',
        mtu: '',
        dns: [],
        tunnelAddresses: ['10.0.0.1/24'],
      },
    ])
  })

  it('checks a peer against the client model, and saves it', async () => {
    api.getJson.mockImplementation(async (path: string) =>
      path === '/wireguard/client/get_client'
        ? {
            client: {
              enabled: '1',
              name: '',
              pubkey: '',
              psk: '',
              tunneladdress: { '': { value: '', selected: 1 } },
              serveraddress: '',
              serverport: '',
              servers: { s1: { value: 'home', selected: 0 } },
              keepalive: '',
            },
          }
        : { rows: [] }
    )
    const { editor } = usePeersStore()
    await editor.open()
    expect(editor.detail?.form).toMatchObject({ tunneladdress: [], servers: [] })
    expect(editor.detail?.options.servers).toEqual([{ value: 's1', label: 'home' }])

    const form = { ...editor.detail!.form, name: 'laptop', servers: ['s1'] }
    api.postJson.mockResolvedValueOnce({
      result: 'failed',
      validations: { 'client.pubkey': 'A value is required.' },
    })
    expect(await editor.verify!(form)).toEqual({ pubkey: 'A value is required.' })
    expect(api.postJson).toHaveBeenLastCalledWith(
      '/tensense/model/validate/{module}/{controller}/{path}',
      { client: expect.objectContaining({ name: 'laptop', servers: 's1' }) },
      { module: 'wireguard', controller: 'client', path: 'clients.client' }
    )

    api.postJson.mockResolvedValueOnce({ result: 'saved', uuid: 'p1' })
    expect(await editor.save(form)).toBe(true)
    expect(api.postJson).toHaveBeenLastCalledWith('/wireguard/client/add_client', {
      client: expect.objectContaining({ name: 'laptop', servers: 's1', enabled: '1' }),
    })
    expect(useWireguardServiceStore().apply.pending).toBe(true)
  })

  it('leaves the instance number to the firewall', async () => {
    api.getJson.mockImplementation(async (path: string) =>
      path === '/wireguard/server/get_server/{uuid}'
        ? {
            server: {
              enabled: '1',
              name: 'home',
              instance: '0',
              pubkey: '',
              privkey: '',
              port: '',
              mtu: '',
              dns: [],
              tunneladdress: [],
              carp_depend_on: { '': { value: 'None', selected: 1 } },
              peers: [],
              disableroutes: '0',
              gateway: '',
              debug: '0',
            },
          }
        : { rows: [] }
    )
    const { editor } = useInstancesStore()
    await editor.open('s1')
    api.postJson.mockResolvedValueOnce({ result: 'saved' })
    expect(await editor.save(editor.detail!.form)).toBe(true)
    const [, body] = api.postJson.mock.calls[0]! as [string, { server: Record<string, string> }]
    expect(body.server).not.toHaveProperty('instance')
    expect(body.server).toMatchObject({ name: 'home', peers: '', carp_depend_on: '' })
  })
})
