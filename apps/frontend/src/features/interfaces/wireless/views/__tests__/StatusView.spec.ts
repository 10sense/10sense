import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import { httpError } from '@/tests/apiErrors'
import { shownErrors } from '@/tests/shownErrors'
import { useWirelessStore } from '../../../devices/stores/wireless'
import { useWirelessStatusStore } from '../../stores/wirelessStatus'
import StatusView from '../StatusView.vue'

vi.mock('@/lib/api', () => ({
  getJson: vi.fn(),
  postJson: vi.fn(),
  postSearch: vi.fn(),
  RECONFIGURE_TIMEOUT: 120_000,
}))
enableAutoUnmount(afterEach)

const network = (ssid: string, bssid: string, signal: string) => ({
  ssid,
  bssid,
  channel: '6',
  rate: '54',
  signal,
  noise: '-96',
  interval: '100',
  caps: 'EPS',
})
const status = {
  present: true,
  networks: [network('far', '00:00:5e:00:53:10', '-80'), network('', '00:00:5e:00:53:11', '-41')],
  stations: [
    {
      address: '00:00:5e:00:53:a1',
      aid: '1',
      channel: '6',
      rate: '72',
      signal: '48.5',
      idle: '15',
      caps: 'EPS',
      flags: 'AQEH',
    },
  ],
}
const devices = [
  { device: 'ath0_wlan1', mode: 'hostap', interface: 'opt2', label: 'Office' },
  { device: 'ath0_wlan2', mode: 'bss', interface: null, label: null },
]
let answers: Record<string, unknown>

async function open(url = '/status', list: object[] = devices) {
  vi.mocked(getJson).mockImplementation(async (path, params) =>
    path === '/tensense/wireless/devices' ? { devices: list } : answers[params!.device!]
  )
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(url)
  const wrapper = mount(StatusView, { global: { plugins: [router] } })
  await flushPromises()
  // A virtual table has empty spacer rows around its own.
  const rows = () =>
    wrapper
      .findAll('tbody tr')
      .map((row) => row.text())
      .filter(Boolean)
  const rescan = () => wrapper.findAll('button').find((b) => b.text() === 'Rescan')
  return { wrapper, router, rows, rescan }
}

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset()
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'ok' })
  answers = { ath0_wlan1: status, ath0_wlan2: { present: false, networks: [], stations: [] } }
})

describe('wireless StatusView', () => {
  it('shows the networks, strongest first, and the stations of the first device', async () => {
    const { wrapper, rows } = await open()
    expect(wrapper.text()).toContain('Nearby networks (2)')
    expect(wrapper.text()).toContain('Connected stations (1)')
    const [first, second, station] = rows()
    expect(first).toContain('Hidden network')
    expect(first).toContain('-41 dBm')
    expect(second).toContain('far')
    expect(station).toContain('48.5 dB')
    expect(station).toContain('15 s')
  })

  it("explains a network's capabilities, and only those it has", async () => {
    answers.ath0_wlan1 = { ...status, networks: [{ ...status.networks[0], caps: 'Es' }] }
    const { wrapper } = await open()
    const chip = wrapper.get('tbody .v-chip')
    expect(chip.text()).toBe('Es')
    const tooltip = wrapper
      .findAllComponents({ name: 'VTooltip' })
      .find((each) => each.element.parentElement?.contains(chip.element) && each.props('text'))
    expect(tooltip!.props('text')).toBe('E: infrastructure mode\ns: short slot time')
  })

  it("explains a station's flags, and names a client's access point without a count", async () => {
    const { wrapper } = await open('/status?device=ath0_wlan1', [{ ...devices[0], mode: 'bss' }])
    expect(wrapper.text()).toContain('Connected access point')
    expect(wrapper.text()).not.toContain('Connected access point (')
    const chip = wrapper
      .findAllComponents({ name: 'CodeChip' })
      .find((each) => each.props('codes') === 'AQEH')!
    expect(chip.getComponent({ name: 'VTooltip' }).props('text')).toBe(
      'A: authorized\nQ: QoS\nE: extended rate (802.11g)\nH: 802.11n'
    )
  })

  it('shows the device in the URL, and puts the choice there', async () => {
    const { wrapper, router } = await open('/status?device=ath0_wlan2')
    expect(wrapper.text()).toContain('ath0_wlan2 does not exist on the firewall yet.')
    await wrapper.getComponent({ name: 'OptionSelect' }).setValue('ath0_wlan1')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ device: 'ath0_wlan1' })
    expect(wrapper.text()).toContain('Nearby networks (2)')
  })

  it('looks again once the changes are applied', async () => {
    const { wrapper } = await open('/status?device=ath0_wlan2')
    const { apply } = useWirelessStore()
    apply.mark()
    await flushPromises()
    answers.ath0_wlan2 = status
    vi.mocked(postJson).mockResolvedValue({ status: 'ok' })
    await apply.apply()
    await flushPromises()
    expect(postJson).toHaveBeenCalledWith(
      '/interfaces/wireless_settings/reconfigure',
      {},
      undefined,
      expect.anything()
    )
    expect(wrapper.text()).toContain('Nearby networks (2)')
  })

  it('says why a reload failed, not that the device is not applied', async () => {
    const { wrapper } = await open('/status?device=ath0_wlan2')
    vi.mocked(getJson).mockRejectedValue(httpError(500))
    await useWirelessStatusStore().status.load('ath0_wlan2')
    await flushPromises()
    expect(wrapper.text()).not.toContain('does not exist on the firewall yet')
    // The networks and the stations.
    expect(shownErrors(wrapper)).toHaveLength(2)
  })

  it('offers no scan with a device that is not applied', async () => {
    const { rescan } = await open('/status?device=ath0_wlan2')
    expect(rescan()).toBeUndefined()
  })

  it('keeps the choice of device, refresh and scan when there are no networks', async () => {
    answers.ath0_wlan1 = { ...status, networks: [] }
    const { wrapper, rescan } = await open()
    expect(wrapper.text()).toContain('The last scan found no networks.')
    const toolbar = wrapper.get('.v-toolbar')
    expect(toolbar.findComponent({ name: 'OptionSelect' }).exists()).toBe(true)
    expect(toolbar.find('[aria-label=Refresh]').exists()).toBe(true)
    expect(toolbar.element.contains(rescan()!.element)).toBe(true)
  })

  it('scans, then shows the new results', async () => {
    const { wrapper, rescan } = await open()
    answers.ath0_wlan1 = { ...status, networks: [] }
    await rescan()!.trigger('click')
    await flushPromises()
    expect(postJson).toHaveBeenCalledWith(
      '/tensense/wireless/rescan/{device}',
      {},
      { device: 'ath0_wlan1' },
      expect.anything()
    )
    expect(wrapper.text()).toContain('The last scan found no networks.')
  })

  it('keeps the last results when a scan fails, and says so', async () => {
    const { wrapper, rescan } = await open()
    vi.mocked(postJson).mockResolvedValue({ result: 'failed' })
    await rescan()!.trigger('click')
    await flushPromises()
    expect(wrapper.get('[role=alert]').text()).toContain('Could not scan with ath0_wlan1.')
    expect(wrapper.text()).toContain('Nearby networks (2)')
  })

  it('does not show the scan of a device that was left', async () => {
    const { router, rescan } = await open()
    let finish!: (answer: object) => void
    vi.mocked(postJson).mockReturnValue(new Promise((resolve) => (finish = resolve)))
    await rescan()!.trigger('click')
    await router.replace('/status?device=ath0_wlan2')
    await flushPromises()
    finish({ result: 'ok' })
    await flushPromises()
    expect(useWirelessStatusStore().status.data?.present).toBe(false)
  })

  it('leads to the devices when there are none', async () => {
    const { wrapper } = await open('/status', [])
    expect(wrapper.text()).toContain('There are no wireless devices yet.')
    expect(wrapper.get('a').attributes('href')).toBe('/interfaces/wireless/devices')
  })
})
