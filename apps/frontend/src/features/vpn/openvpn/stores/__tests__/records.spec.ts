import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const api = vi.hoisted(() => ({
  getJson: vi.fn(),
  postJson: vi.fn(),
  RECONFIGURE_TIMEOUT: 120_000,
}))
vi.mock('@/lib/api', () => api)

import { useInstancesStore } from '../instances'
import { useOverridesStore } from '../overrides'
import { useStaticKeysStore } from '../staticKeys'

describe('OpenVPN stores', () => {
  beforeEach(() => {
    // The pending flags are kept in localStorage.
    localStorage.clear()
    setActivePinia(createPinia())
    vi.resetAllMocks()
  })

  it('lists instances with their role’s label', async () => {
    api.getJson.mockResolvedValue({
      rows: [
        {
          uuid: 'i1',
          enabled: '1',
          description: 'road warriors',
          role: 'server',
          '%role': 'Server',
          proto: 'udp',
          '%proto': 'UDP (IPv4)',
          port: '1194',
          dev_type: 'tun',
        },
      ],
    })
    const { list } = useInstancesStore()
    await list.load()
    expect(list.rows).toEqual([
      {
        id: 'i1',
        enabled: true,
        description: 'road warriors',
        role: 'server',
        roleLabel: 'Server',
        proto: 'UDP (IPv4)',
        port: '1194',
      },
    ])
  })

  it('never keeps a static key in the list', async () => {
    api.getJson.mockResolvedValue({
      rows: [{ uuid: 'k1', mode: 'crypt', '%mode': 'crypt (…)', key: 'secret', description: 'k' }],
    })
    const { list } = useStaticKeysStore()
    await list.load()
    expect(list.rows).toEqual([{ id: 'k1', description: 'k', mode: 'crypt (…)' }])
  })

  it('generates a key of the mode chosen', async () => {
    api.getJson.mockResolvedValue({ result: 'ok', key: 'new key' })
    const { key } = useStaticKeysStore()
    const use = vi.fn()
    await key.run(use, 'auth')
    expect(api.getJson).toHaveBeenCalledWith('/openvpn/instances/gen_key/{type}', {
      type: 'tls-auth',
    })
    expect(use).toHaveBeenCalledWith({ result: 'ok', key: 'new key' })
  })

  it('checks an override against its model, and a removal waits for apply', async () => {
    api.getJson.mockImplementation(async (path: string) =>
      path === '/openvpn/client_overwrites/get'
        ? {
            cso: {
              enabled: '1',
              servers: [],
              common_name: '',
              block: '0',
              push_reset: '0',
              tunnel_network: '',
              tunnel_networkv6: '',
              local_networks: { '': { value: '', selected: 1 } },
              remote_networks: { '': { value: '', selected: 1 } },
              route_gateway: '',
              redirect_gateway: { def1: { value: 'default', selected: 0 } },
              register_dns: '0',
              dns_domain: { '': { value: '', selected: 1 } },
              dns_domain_search: { '': { value: '', selected: 1 } },
              dns_servers: { '': { value: '', selected: 1 } },
              ntp_servers: { '': { value: '', selected: 1 } },
              wins_servers: { '': { value: '', selected: 1 } },
              description: '',
            },
          }
        : { rows: [] }
    )
    const { apply, editor, removal } = useOverridesStore()
    await editor.open()
    const form = { ...editor.detail!.form, common_name: 'alice', local_networks: ['10.0.0.0/24'] }
    api.postJson.mockResolvedValueOnce({
      result: 'failed',
      validations: { 'cso.tunnel_network': 'Please specify a valid network segment.' },
    })
    expect(await editor.verify!(form)).toEqual({
      tunnel_network: 'Please specify a valid network segment.',
    })
    expect(api.postJson).toHaveBeenLastCalledWith(
      '/tensense/model/validate/{module}/{controller}/{path}',
      { cso: expect.objectContaining({ common_name: 'alice', local_networks: '10.0.0.0/24' }) },
      { module: 'openvpn', controller: 'client_overwrites', path: 'Overwrites.Overwrite' }
    )

    api.postJson.mockResolvedValueOnce({ result: 'deleted' })
    await removal.run('o1', 'alice')
    expect(api.postJson).toHaveBeenLastCalledWith(
      '/openvpn/client_overwrites/del/{uuid}',
      {},
      { uuid: 'o1' }
    )
    expect(apply.pending).toBe(true)
  })

  it('has one apply for the instances, overrides and static keys', async () => {
    api.getJson.mockResolvedValue({ rows: [] })
    api.postJson.mockResolvedValue({ result: 'deleted' })
    const stores = [useInstancesStore(), useOverridesStore(), useStaticKeysStore()]
    for (const { removal } of stores) await removal.run('r1', 'one')

    for (const { apply } of stores) expect(apply.changes).toHaveLength(3)
    api.postJson.mockResolvedValue({ result: 'ok' })
    await stores[0]!.apply.apply()
    for (const { apply } of stores) expect(apply.pending).toBe(false)
  })

  it('leaves the instance number out of the live check', async () => {
    api.getJson.mockResolvedValue({
      instance: { role: { server: { value: 'Server', selected: 1 } } },
    })
    const { editor } = useInstancesStore()
    await editor.open()
    api.postJson.mockResolvedValueOnce({
      result: 'failed',
      validations: { 'instance.vpnid': 'A value is required.', 'instance.port': 'Bad port.' },
    })
    expect(await editor.verify!(editor.detail!.form)).toEqual({ port: 'Bad port.' })
  })

  it('asks the firewall to number a new instance, and leaves an existing one’s alone', async () => {
    api.getJson.mockResolvedValue({
      instance: { role: { server: { value: 'Server', selected: 1 } } },
      rows: [],
    })
    api.postJson.mockResolvedValue({ result: 'saved', uuid: 'i1' })
    const { editor } = useInstancesStore()
    await editor.open()
    await editor.save(editor.detail!.form)
    expect(api.postJson).toHaveBeenCalledWith('/openvpn/instances/add', {
      instance: expect.objectContaining({ role: 'server', vpnid: '' }),
    })

    api.postJson.mockClear()
    await editor.open('i1')
    await editor.save(editor.detail!.form)
    const [path, body] = api.postJson.mock.calls.at(-1)!
    expect(path).toBe('/openvpn/instances/set/{uuid}')
    expect(body.instance).not.toHaveProperty('vpnid')
  })
})
