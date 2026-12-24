import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const api = vi.hoisted(() => ({
  getJson: vi.fn(),
  postJson: vi.fn(),
  postSearch: vi.fn(),
  RECONFIGURE_TIMEOUT: 120_000,
}))
vi.mock('@/lib/api', () => api)

import { useHostwatchHostsStore } from '../hosts'
import { useHostwatchSettingsStore } from '../settings'

const settings = {
  hostdiscovery: {
    general: {
      enabled: '1',
      promisc: '0',
      verbose: '1',
      skip_nets: '10.9.0.0/16,fd00::/8',
      expire4_interval: '',
      expire6_interval: '7200',
      interface: {
        lan: { value: 'LAN', selected: 1 },
        opt1: { value: 'DMZ', selected: 0 },
      },
    },
  },
}

describe('Hostwatch stores', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
    vi.resetAllMocks()
  })

  it('reads the settings', async () => {
    api.getJson.mockResolvedValue(settings)
    const { form } = useHostwatchSettingsStore()
    await form.load()
    expect(form.form).toEqual({
      'general.enabled': true,
      'general.interface': ['lan'],
      'general.promisc': false,
      'general.verbose': true,
      'general.expire4_interval': '',
      'general.expire6_interval': '7200',
      'general.skip_nets': ['10.9.0.0/16', 'fd00::/8'],
    })
    expect(form.options?.['general.interface']).toHaveLength(2)
  })

  it('names the interfaces it listens on: those chosen, or all', async () => {
    api.getJson.mockResolvedValue(settings)
    const store = useHostwatchSettingsStore()
    expect(store.listening).toBeNull()
    await store.form.load()
    expect(store.listening).toEqual(['LAN'])
    // Unsaved edits don't count.
    store.form.form!['general.interface'] = []
    expect(store.listening).toEqual(['LAN'])
    store.form.saved!['general.interface'] = []
    expect(store.listening).toEqual(['LAN', 'DMZ'])
  })

  it('saves the settings, then applies them', async () => {
    api.getJson.mockResolvedValueOnce(settings).mockResolvedValue({ status: 'running' })
    api.postJson.mockResolvedValueOnce({ result: 'saved' }).mockResolvedValue({ status: 'ok' })
    const { form } = useHostwatchSettingsStore()
    await form.load()
    form.form!['general.interface'] = ['lan', 'opt1']
    expect(await form.save()).toBe(true)
    expect(api.postJson.mock.calls[0]?.slice(0, 2)).toEqual([
      '/hostdiscovery/settings/set',
      {
        hostdiscovery: {
          general: {
            enabled: '1',
            interface: 'lan,opt1',
            promisc: '0',
            verbose: '1',
            expire4_interval: '',
            expire6_interval: '7200',
            skip_nets: '10.9.0.0/16,fd00::/8',
          },
        },
      },
    ])
    expect(api.postJson.mock.calls[1]?.[0]).toBe('/hostdiscovery/service/reconfigure')
    expect(form.pending).toBe(false)
  })

  it('maps the validations of the firewall to the fields', async () => {
    api.getJson.mockResolvedValue(settings)
    api.postJson.mockResolvedValue({
      result: 'failed',
      validations: { 'hostdiscovery.general.expire4_interval': 'Too small.' },
    })
    const { form } = useHostwatchSettingsStore()
    await form.load()
    form.form!['general.expire4_interval'] = '3600'
    expect(await form.save()).toBe(false)
    expect(form.validations).toEqual({ 'general.expire4_interval': 'Too small.' })
  })

  it('lists the discovered hosts', async () => {
    api.postSearch.mockResolvedValue({
      rows: [
        {
          source: 'hostwatch',
          interface_name: 'LAN',
          ether_address: 'bc:24:11:00:00:31',
          ip_address: '10.11.11.31',
          organization_name: null,
          first_seen: '2026-12-01T08:00:00Z',
          last_seen: 'soon',
        },
      ],
    })
    const { list } = useHostwatchHostsStore()
    await list.load()
    expect(list.rows).toEqual([
      {
        id: 'LAN|bc:24:11:00:00:31|10.11.11.31',
        interfaceName: 'LAN',
        ip: '10.11.11.31',
        mac: 'bc:24:11:00:00:31',
        organization: '',
        firstSeen: Date.UTC(2026, 11, 1, 8),
        lastSeen: null,
      },
    ])
  })

  it('looks up each name once, and leaves those it cannot find empty', async () => {
    api.getJson.mockResolvedValue({ '10.0.0.1': 'gw.example', '10.0.0.2': '10.0.0.2' })
    const store = useHostwatchHostsStore()
    const lookUp = store.lookUp(['10.0.0.1', '10.0.0.2', '10.0.0.1'])
    expect(store.names.get('10.0.0.1')).toBeNull()
    await lookUp
    expect(store.names.get('10.0.0.1')).toBe('gw.example')
    expect(store.names.get('10.0.0.2')).toBe('')
    await store.lookUp(['10.0.0.1'])
    expect(api.getJson).toHaveBeenCalledTimes(1)
  })

  it('leaves the names empty when the lookup fails', async () => {
    api.getJson.mockRejectedValue(new Error('down'))
    const store = useHostwatchHostsStore()
    await store.lookUp(['10.0.0.3'])
    expect(store.names.get('10.0.0.3')).toBe('')
  })
})
