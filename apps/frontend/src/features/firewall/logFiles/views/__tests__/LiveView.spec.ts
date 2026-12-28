import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import { getJson, postSearch } from '@/lib/api'
import { shownErrors } from '@/tests/shownErrors'
import { httpError } from '@/tests/apiErrors'
import { entry } from '../../__tests__/fixtures'
import LiveView from '../LiveView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const log = [
  entry('d3', {
    action: 'block',
    dir: 'in',
    protoname: 'tcp',
    label: 'Default deny',
    dstport: '22',
  }),
  entry('d2', { interface: 'vtnet1', src: '10.0.0.7', label: 'Allow LAN' }),
  entry('d1'),
]

beforeEach(() => {
  document.body.innerHTML = ''
  vi.mocked(postSearch)
    .mockReset()
    .mockResolvedValue({
      rows: [{ uuid: 't1', name: 'LAN out', filters: 'interface=vtnet1,action=pass', or: '1' }],
    })
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) =>
      path === '/diagnostics/interface/get_interface_names' ? { vtnet0: 'WAN', vtnet1: 'LAN' } : log
    )
})
afterEach(() => vi.useRealTimers())

async function mountView(path = '/firewall/log-files/live') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(path)
  const wrapper = mount(LiveView, {
    attachTo: document.body,
    global: { plugins: [createPinia(), router] },
  })
  await flushPromises()
  return { wrapper, router }
}
type Wrapper = Awaited<ReturnType<typeof mountView>>['wrapper']

/** The entries' labels, in their order (not the "no matches" row). */
const labels = (wrapper: Wrapper) =>
  wrapper
    .findAll('tbody tr')
    .filter((tr) => tr.find('[role="rowheader"]').exists())
    .map((tr) => tr.findAll('td').at(-1)?.text())

describe('LiveView', () => {
  it('lists the newest entries first, in upstream’s columns', async () => {
    const { wrapper } = await mountView()
    expect(getJson).toHaveBeenCalledWith('/diagnostics/firewall/log', undefined, { limit: '1000' })
    expect(wrapper.findAll('thead th').map((th) => th.text())).toEqual([
      'Interface',
      'Direction',
      'Time',
      'Protocol',
      'Source',
      'Destination',
      'Action',
      'Label',
    ])
    const [first] = wrapper.findAll('tbody tr')
    expect(first!.findAll('td').map((cell) => cell.text())).toEqual([
      'WAN',
      '',
      expect.stringMatching(/\S/),
      'TCP',
      '10.0.0.3:123',
      '192.0.2.10:22',
      'block',
      'Default deny',
    ])
    expect(first!.find('[aria-label="In"]').exists()).toBe(true)
    // Tinted by action, as upstream's rows: the block red, the passes green.
    expect(first!.classes()).toContain('row-danger')
    expect(labels(wrapper)).toEqual(['Default deny', 'Allow LAN', expect.stringMatching(/let out/)])
  })

  it('filters by the URL’s filters, and by the builder’s, which it adds there', async () => {
    const { wrapper, router } = await mountView('/firewall/log-files/live?filter=action%3Dpass')
    expect(labels(wrapper)).toEqual(['Allow LAN', expect.stringMatching(/let out/)])
    expect(wrapper.get('[role="listitem"]').text()).toBe('Action is pass')

    await wrapper.get('#firewall-live-filter-value').setValue('LAN')
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Add filter')!
      .trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.filter).toEqual(['action=pass', 'action~LAN'])
    expect(labels(wrapper)).toEqual([])

    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'any')!
      .trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.any).toBe('1')
    expect(labels(wrapper)).toHaveLength(2)

    await wrapper.get('[aria-label="Remove filter Action is pass"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.filter).toEqual(['action~LAN'])
  })

  it('opens an entry in the drawer, keeping the filters', async () => {
    const { wrapper } = await mountView('/firewall/log-files/live?filter=action%3Dblock')
    const link = wrapper.get('tbody tr a')
    expect(link.attributes('href')).toBe('/firewall/log-files/live/edit/d3?filter=action=block')
  })

  it('applies a template’s filters and Match any to the URL at once', async () => {
    const { wrapper, router } = await mountView('/firewall/log-files/live?filter=action%3Dblock')
    const picker = wrapper
      .findAllComponents(OptionSelect)
      .find((select) => select.props('id') === 'firewall-live-template')!
    picker.vm.$emit('update:modelValue', 't1')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({
      filter: ['interface=vtnet1', 'action=pass'],
      any: '1',
    })
    expect(labels(wrapper)).toEqual(['Allow LAN', expect.stringMatching(/let out/)])
  })

  it('keeps as many entries as chosen in the auto-refresh menu', async () => {
    const { wrapper } = await mountView()
    await wrapper.get('[aria-label="Auto-refresh options"]').trigger('click')
    await flushPromises()
    const menu = document.querySelector('[role="dialog"][aria-label="Auto-refresh options"]')!
    expect(menu.textContent).toContain('Keep the newest')
    const radios = [...menu.querySelectorAll<HTMLInputElement>('input[type="radio"]')]
    expect(radios.map((radio) => radio.closest('.v-radio')?.textContent?.trim())).toEqual([
      '1,000 entries',
      '5,000 entries',
      '10,000 entries',
    ])
    expect(radios[0]!.checked).toBe(true)
    radios[1]!.click()
    await flushPromises()
    // Not the last call for sure: a poll may have come since.
    expect(getJson).toHaveBeenCalledWith('/diagnostics/firewall/log', undefined, { limit: '5000' })
  })

  it('loads the log once, and nothing more while that load runs', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    vi.mocked(getJson).mockImplementation(() => new Promise(() => {}))
    await mountView()
    vi.advanceTimersByTime(10_000)
    await flushPromises()
    const reads = vi.mocked(getJson).mock.calls.filter(([path]) => path.endsWith('/log'))
    expect(reads).toEqual([['/diagnostics/firewall/log', undefined, { limit: '1000' }]])
  })

  it('asks for what came since the newest every two seconds, until paused', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const { wrapper } = await mountView()
    vi.mocked(getJson).mockClear()
    vi.advanceTimersByTime(2000)
    await flushPromises()
    expect(getJson).toHaveBeenCalledWith('/diagnostics/firewall/log', undefined, { digest: 'd3' })

    const toggle = wrapper.get('#firewall-live-auto-refresh')
    expect(toggle.attributes('aria-pressed')).toBe('true')
    await toggle.trigger('click')
    expect(toggle.attributes('aria-pressed')).toBe('false')
    expect(wrapper.get('[aria-label="Auto-refresh options"]').attributes('disabled')).toBeDefined()
    vi.mocked(getJson).mockClear()
    vi.advanceTimersByTime(6000)
    await flushPromises()
    expect(getJson).not.toHaveBeenCalled()
  })

  it('looks names up again on Refresh, two minutes after their lookup failed', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    let answer = () => Promise.reject<unknown>(new Error('down'))
    const log = vi.mocked(getJson).getMockImplementation()!
    vi.mocked(getJson).mockImplementation(async (...args) =>
      args[0] === '/diagnostics/dns/reverse_lookup' ? answer() : log(...args)
    )
    const { wrapper } = await mountView()
    await wrapper.get('#firewall-live-lookup').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('10.0.0.7')

    // The log has nothing new: the rows stay as they are.
    answer = async () => ({ '10.0.0.7': 'nas.example' })
    const refresh = async () => {
      await wrapper.get('button[aria-label="Refresh"]').trigger('click')
      await flushPromises()
    }
    await refresh()
    expect(wrapper.text()).not.toContain('nas.example')
    vi.advanceTimersByTime(120_001)
    await refresh()
    expect(wrapper.text()).toContain('nas.example')
  })

  it.each([
    ['fails', () => Promise.reject(httpError(500))],
    ['gives a malformed answer', () => Promise.resolve('nothing')],
  ])('says why in place of the interfaces to filter by when their load %s', async (_, answer) => {
    vi.mocked(getJson).mockImplementation((path) =>
      path === '/diagnostics/interface/get_interface_names' ? answer() : Promise.resolve(log)
    )
    const { wrapper } = await mountView('/firewall/log-files/live?filter=interface%3Dvtnet1')
    const value = () => wrapper.get('#firewall-live-filter-value')
    // Only while an interface is to be chosen: any other value is typed in.
    expect(shownErrors(wrapper)).toEqual([])
    expect(value().isVisible()).toBe(true)
    // The device name stands, in the chip and the rows.
    expect(wrapper.get('[role="listitem"]').text()).toBe('Interface is vtnet1')
    expect(wrapper.get('tbody tr').text()).toContain('vtnet1')

    wrapper
      .findAllComponents(OptionSelect)
      .find((select) => select.props('id') === 'firewall-live-filter-field')!
      .vm.$emit('update:modelValue', 'interface')
    await flushPromises()
    expect(shownErrors(wrapper)).toEqual([
      expect.stringContaining('Could not load the interface names.'),
    ])
    expect(value().isVisible()).toBe(false)
  })
})
