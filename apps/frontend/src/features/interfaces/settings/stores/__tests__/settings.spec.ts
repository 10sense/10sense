import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const api = vi.hoisted(() => ({
  getJson: vi.fn(),
  postJson: vi.fn(),
  RECONFIGURE_TIMEOUT: 120_000,
}))
vi.mock('@/lib/api', () => api)

import { useInterfaceSettingsStore } from '../settings'

const response = {
  settings: {
    disablechecksumoffloading: '1',
    disablesegmentationoffloading: '0',
    disablelargereceiveoffloading: '1',
    // An OptionField keyed 0..2 arrives as a JSON array.
    disablevlanhwfilter: [
      { value: 'Enable VLAN Hardware Filtering', selected: 0 },
      { value: 'Disable VLAN Hardware Filtering', selected: 0 },
      { value: 'Leave default', selected: 1 },
    ],
    disableipv6: '0',
    dhcp6_norelease: '0',
    dhcp6_debug: '1',
    dhcp6_duid: '',
    dhcp6_ratimeout: '10',
  },
  duids: {
    current: '00:01:00:01:31:56:DC:01:BC:24:11:DF:B4:14',
    ll: '00:03:00:01:BC:24:11:95:47:D7',
    default: 'XX:XX',
  },
}

describe('interface settings store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
    vi.resetAllMocks()
  })

  it('reads a tab of the settings, and the DUIDs to insert', async () => {
    api.getJson.mockResolvedValue(response)
    const store = useInterfaceSettingsStore()
    await store.general.load()
    expect(store.general.form).toEqual({
      disablechecksumoffloading: true,
      disablesegmentationoffloading: false,
      disablelargereceiveoffloading: true,
      disablevlanhwfilter: '2',
    })
    expect(store.general.options?.disablevlanhwfilter?.map((o) => o.label)).toEqual([
      'Enable VLAN Hardware Filtering',
      'Disable VLAN Hardware Filtering',
      'Leave default',
    ])
    expect(store.duids).toMatchObject({ current: response.duids.current, ll: response.duids.ll })
  })

  it('saves only the tab’s own fields, then applies', async () => {
    api.getJson.mockResolvedValue(response)
    api.postJson.mockResolvedValueOnce({ result: 'saved' }).mockResolvedValue({ status: 'ok' })
    const { ipv6 } = useInterfaceSettingsStore()
    await ipv6.load()
    ipv6.form!.dhcp6_duid = response.duids.ll
    expect(await ipv6.save()).toBe(true)
    expect(api.postJson).toHaveBeenNthCalledWith(1, '/interfaces/settings/set', {
      settings: {
        disableipv6: '0',
        dhcp6_debug: '1',
        dhcp6_norelease: '0',
        dhcp6_ratimeout: '10',
        dhcp6_duid: response.duids.ll,
      },
    })
    expect(api.postJson.mock.calls[1]?.[0]).toBe('/interfaces/settings/reconfigure')
  })

  it('requires the timeout, as the model does', async () => {
    api.getJson.mockResolvedValue(response)
    const { ipv6 } = useInterfaceSettingsStore()
    await ipv6.load()
    expect(ipv6.validator?.required(ipv6.form!)).toContain('dhcp6_ratimeout')
    expect(Object.keys(ipv6.validator!.check({ ...ipv6.form!, dhcp6_ratimeout: 'x' }))).toEqual([
      'dhcp6_ratimeout',
    ])
  })
})
