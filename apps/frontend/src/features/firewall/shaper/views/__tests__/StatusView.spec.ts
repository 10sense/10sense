import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson } from '@/lib/api'
import { statistics } from '../../__tests__/fixtures'
import { useShaperStatusStore } from '../../stores/status'
import StatusView from '../StatusView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

beforeEach(() => {
  document.body.innerHTML = ''
  vi.mocked(getJson).mockReset().mockResolvedValue(statistics)
})

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/firewall/shaper/status')
  const wrapper = mount(StatusView, {
    attachTo: document.body,
    global: { plugins: [createPinia(), router] },
  })
  await flushPromises()
  return wrapper
}
type Wrapper = Awaited<ReturnType<typeof mountView>>

/** The main table's rows, by their row header. */
const rowHeaders = (wrapper: Wrapper) =>
  wrapper.findAll('table > tbody > tr > th[scope="row"]').map((th) => th.text())
const row = (wrapper: Wrapper, name: string) =>
  wrapper
    .findAll('table > tbody > tr')
    .find((tr) => tr.find('th[scope="row"]').exists() && tr.find('th').text() === name)!
const cells = (wrapper: Wrapper, name: string) =>
  row(wrapper, name)
    .findAll(':scope > td, :scope > th')
    .map((cell) => cell.text())

describe('StatusView', () => {
  it('shows each pipe and its queues, with their traffic and a queue’s share', async () => {
    const wrapper = await mountView()
    expect(getJson).toHaveBeenCalledWith('/trafficshaper/service/statistics')
    expect(rowHeaders(wrapper)).toEqual(['Download', 'Voice', 'Bulk', 'Idle', 'Upload'])
    expect(cells(wrapper, 'Download')).toEqual([
      'Pipe',
      '10000',
      'Download',
      '10.000 Mbit/s',
      '400',
      '117.19 KiB',
      expect.stringMatching(/\S/),
    ])
    expect(cells(wrapper, 'Voice').slice(4, 6)).toEqual(['300 75%', '29.3 KiB 25%'])
    expect(cells(wrapper, 'Idle').slice(4)).toEqual(['', '', ''])
    expect(row(wrapper, 'Upload').find('[aria-label="Delay (ms): 20"]').exists()).toBe(true)
    expect(row(wrapper, 'Voice').find('[aria-label^="q 50"]').exists()).toBe(true)
    expect(wrapper.find('dl[aria-label="Legend"]').text()).toBe('PipeQueueRule')
  })

  it('shows the rules and the active flows when asked', async () => {
    const wrapper = await mountView()
    expect(rowHeaders(wrapper)).not.toContain('VoIP')
    expect(wrapper.text()).not.toContain('192.0.2.4/5060')

    await wrapper.find('#shaper-status-rules').setValue(true)
    expect(rowHeaders(wrapper)).toEqual([
      'Download',
      'Voice',
      'VoIP',
      'Bulk',
      'Downloads',
      'Idle',
      'Upload',
    ])
    expect(cells(wrapper, 'VoIP').slice(0, 6)).toEqual(['Rule', '', 'VoIP', '', '300', '29.3 KiB'])

    await wrapper.find('#shaper-status-flows').setValue(true)
    const flows = wrapper.find('table table')
    expect(flows.find('caption').text()).toBe('Current activity of 10000.1')
    expect(flows.findAll('tbody td').map((td) => td.text())).toEqual([
      'udp',
      expect.stringContaining('10.0.0.2/5060'),
      expect.stringContaining('192.0.2.4/5060'),
      '3',
      '300 byte',
      '0',
      '0 byte',
    ])
  })

  it('says so when no pipe runs, and refreshes on request', async () => {
    vi.mocked(getJson).mockResolvedValue({ status: 'ok', items: [] })
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('No pipes are running.')

    vi.mocked(getJson).mockResolvedValue(statistics)
    await wrapper.find('button[aria-label="Refresh"]').trigger('click')
    await flushPromises()
    expect(getJson).toHaveBeenCalledTimes(2)
    expect(rowHeaders(wrapper)).toContain('Download')
  })

  it('shows a failure to read dummynet as an error', async () => {
    vi.mocked(getJson).mockResolvedValue({ status: 'failed' })
    const wrapper = await mountView()
    expect(useShaperStatusStore().activity.error).toEqual([
      { key: 'firewall.shaper.status.errors.load' },
      { key: 'errors.cause.unexpected' },
    ])
    expect(wrapper.text()).not.toContain('No pipes are running.')
  })
})
