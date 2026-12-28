import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const api = vi.hoisted(() => ({
  getJson: vi.fn(),
  postJson: vi.fn(),
  postSearch: vi.fn(),
  RECONFIGURE_TIMEOUT: 120_000,
}))
vi.mock('@/lib/api', () => api)

import { useDhcRelayRelaysStore } from '../relays'
import { useDhcRelayDestinationsStore } from '../destinations'

describe('DHCP Relay stores', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    // The pending flags are kept in localStorage.
    localStorage.clear()
    vi.resetAllMocks()
  })

  it('reads relays with their names and daemon state', async () => {
    api.postSearch.mockResolvedValue({
      rows: [
        {
          uuid: 'a',
          enabled: '1',
          interface: 'lan',
          '%interface': 'LAN',
          destination: 'd',
          '%destination': 'Core',
          agent_info: '1',
          status: 'green',
        },
        {
          uuid: 'b',
          enabled: '1',
          interface: 'opt1',
          destination: '',
          agent_info: '0',
          status: 'red',
        },
        {
          uuid: 'c',
          enabled: '0',
          interface: 'opt2',
          destination: '',
          agent_info: '0',
          status: 'grey',
        },
      ],
    })
    const { list } = useDhcRelayRelaysStore()
    await list.load()
    expect(
      list.rows.map((row) => [row.interfaceName, row.destination, row.agentInfo, row.state])
    ).toEqual([
      ['LAN', 'Core', true, 'running'],
      ['opt1', '', false, 'stopped'],
      ['opt2', '', false, 'off'],
    ])
  })

  it('splits a destination into its servers', async () => {
    api.postSearch.mockResolvedValue({
      rows: [{ uuid: 'd', name: 'Core', server: '10.0.0.1,10.0.0.2' }],
    })
    const { list } = useDhcRelayDestinationsStore()
    await list.load()
    expect(list.rows).toEqual([{ id: 'd', name: 'Core', servers: ['10.0.0.1', '10.0.0.2'] }])
  })

  it('marks a toggle pending and reloads the relays', async () => {
    api.postJson.mockResolvedValue({ result: 'Disabled' })
    api.postSearch.mockResolvedValue({ rows: [] })
    const relays = useDhcRelayRelaysStore()
    await relays.toggle.run('a', false, 'LAN')
    expect(api.postJson).toHaveBeenCalledWith(
      '/dhcrelay/settings/toggle_relay/{uuid}/{enabled}',
      {},
      { uuid: 'a', enabled: '0' }
    )
    expect(relays.apply.pending).toBe(true)
    expect(useDhcRelayDestinationsStore().apply.pending).toBe(true)
    expect(api.postSearch).toHaveBeenCalledWith('/dhcrelay/settings/search_relay')
  })

  it('asks the firewall to check a destination', async () => {
    api.getJson.mockResolvedValue({
      destination: { name: 'Core', server: { x: { value: 'x', selected: 1 } } },
    })
    api.postJson.mockResolvedValue({
      result: 'failed',
      validations: {
        'destination.server': 'Please specify a valid network segment or IP address.',
      },
    })
    const { editor } = useDhcRelayDestinationsStore()
    await editor.open('d')
    expect(await editor.verify!(editor.detail!.form)).toEqual({
      server: 'Please specify a valid network segment or IP address.',
    })
    expect(api.postJson).toHaveBeenCalledWith(
      '/tensense/model/validate/{module}/{controller}/{path}/{uuid}',
      { destination: { name: 'Core', server: 'x' } },
      { module: 'dhcrelay', controller: 'settings', path: 'destinations', uuid: 'd' }
    )
  })

  it('keeps nothing pending when a destination in use is not removed', async () => {
    api.postJson.mockResolvedValue({ result: 'failed' })
    const destinations = useDhcRelayDestinationsStore()
    await destinations.removal.run('d', 'Core')
    expect(destinations.apply.pending).toBe(false)
  })

  it('reloads the relays after an apply, once they were loaded', async () => {
    api.postJson.mockResolvedValue({ status: 'ok' })
    api.postSearch.mockResolvedValue({ rows: [] })
    // As on the destinations page: its store alone.
    const destinations = useDhcRelayDestinationsStore()
    await destinations.apply.apply()
    expect(api.postSearch).not.toHaveBeenCalled()

    await useDhcRelayRelaysStore().list.load()
    api.postSearch.mockClear()
    await destinations.apply.apply()
    expect(api.postSearch.mock.calls).toEqual([['/dhcrelay/settings/search_relay']])
  })
})
