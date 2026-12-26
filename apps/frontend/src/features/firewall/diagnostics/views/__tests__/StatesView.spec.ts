import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import IpAddressLabel from '@/features/app/components/IpAddressLabel.vue'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import { getJson, postJson } from '@/lib/api'
import StatesView from '../StatesView.vue'

vi.mock('@/lib/api', async (actual) => ({
  ...(await actual<typeof import('@/lib/api')>()),
  getJson: vi.fn(),
  postJson: vi.fn(),
}))
enableAutoUnmount(afterEach)

const uuid = '0d5ac3e1-4a5c-4b7e-9c55-2c1f3c8e8a10'
const rows = [
  {
    id: 'aa/01',
    label: uuid,
    descr: 'Allow LAN',
    interface: 'LAN',
    direction: 'in',
    proto: 'tcp',
    src_addr: '10.0.0.2',
    src_port: '5000',
    nat_addr: null,
    nat_port: null,
    dst_addr: '192.0.2.1',
    dst_port: '443',
    gateway: null,
    state: 'ESTABLISHED:ESTABLISHED',
  },
  {
    id: 'bb/02',
    label: '9feb1ff22602ce7fa249ca38a748a8d6',
    descr: 'let out anything from firewall host itself',
    interface: 'WAN',
    direction: 'out',
    proto: 'udp',
    src_addr: '198.51.100.7',
    src_port: '123',
    nat_addr: null,
    nat_port: null,
    dst_addr: '203.0.113.5',
    dst_port: '123',
    gateway: null,
    state: 'MULTIPLE:SINGLE',
  },
]

beforeEach(() => {
  document.body.innerHTML = ''
  vi.mocked(getJson)
    .mockReset()
    .mockResolvedValue({ items: [{ id: 'r1', descr: 'Allow LAN' }] })
  vi.mocked(postJson)
    .mockReset()
    .mockImplementation(async (path) =>
      path === '/diagnostics/firewall/query_states'
        ? { total: rows.length, rows }
        : path === '/diagnostics/firewall/kill_states'
          ? { result: 'ok', dropped_states: 2 }
          : { result: 'ok' }
    )
})

async function mountView(path = '/firewall/diagnostics/states/list') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(path)
  const wrapper = mount(StatesView, {
    attachTo: document.body,
    global: { plugins: [createPinia(), router] },
  })
  await flushPromises()
  return { wrapper, router }
}

const queried = () =>
  vi
    .mocked(postJson)
    .mock.calls.filter(([path]) => path === '/diagnostics/firewall/query_states')
    .map(([, body]) => body)

const confirm = async (label: string) => {
  const buttons = [...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')]
  buttons.find((b) => b.textContent?.trim() === label)!.click()
  await flushPromises()
}

describe('StatesView', () => {
  it("lists the states in upstream's columns; a rule made here links to Rules", async () => {
    const { wrapper } = await mountView()
    expect(queried()).toEqual([{ current: 1, rowCount: 25 }])
    expect(wrapper.findAll('thead th').map((th) => th.text())).toEqual([
      'Int',
      'Dir',
      'Proto',
      'Source',
      'Nat',
      'Destination',
      'Gateway',
      'State',
      'Rule',
      'Actions',
    ])
    const [lan, wan] = wrapper.findAll('tbody tr')
    expect(
      lan!
        .findAll('th, td')
        .map((c) => c.text())
        .slice(0, 9)
    ).toEqual([
      'LAN',
      '',
      'tcp',
      expect.stringContaining('10.0.0.2:5000'),
      '',
      expect.stringContaining('192.0.2.1:443'),
      '',
      'ESTABLISHED:ESTABLISHED',
      'Allow LAN',
    ])
    expect(lan!.find('[aria-label="In"]').exists()).toBe(true)
    expect(lan!.get('a').attributes('href')).toBe(`/firewall/rules/all-rules/edit/${uuid}`)
    expect(wan!.find('a').exists()).toBe(false)
    expect(wan!.find('[aria-label="Out"]').exists()).toBe(true)
  })

  it('chooses a row by a click on its address while managing, with nothing to copy', async () => {
    vi.mocked(postJson).mockResolvedValue({
      total: 1,
      rows: [{ ...rows[0], gateway: '192.0.2.254' }],
    })
    const { wrapper } = await mountView()
    const labels = () => wrapper.findAllComponents(IpAddressLabel).map((label) => label.text())
    expect(labels()).toHaveLength(3)

    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Manage')!
      .trigger('click')
    expect(labels()).toEqual([])
    const row = wrapper.get('tbody tr')
    const checkbox = () => row.get('input[type="checkbox"]').element as HTMLInputElement
    for (const [address, chosen] of [
      ['10.0.0.2', true],
      ['192.0.2.1', false],
      ['192.0.2.254', true],
    ] as const) {
      await row
        .findAll('td span')
        .filter((span) => span.text() === address)
        .at(-1)!
        .trigger('click')
      expect(checkbox().checked).toBe(chosen)
    }
  })

  it('filters by the rule of the URL, and puts another in it', async () => {
    const { wrapper, router } = await mountView('/firewall/diagnostics/states/list?rule=r1')
    expect(queried()).toEqual([{ current: 1, rowCount: 25, ruleid: 'r1' }])
    wrapper.findComponent(OptionSelect).vm.$emit('update:modelValue', '')
    await flushPromises()
    expect(router.currentRoute.value.query.rule).toBeUndefined()
    expect(queried().at(-1)).toEqual({ current: 1, rowCount: 25 })
  })

  it('offers to kill the matching states only while filtered', async () => {
    const kill = 'Kill matching states'
    const { wrapper } = await mountView()
    expect(wrapper.text()).not.toContain(kill)
    const { wrapper: filtered } = await mountView('/firewall/diagnostics/states/list?rule=r1')
    const button = filtered.findAll('button').find((b) => b.text() === kill)!
    await button.trigger('click')
    await confirm(kill)
    expect(postJson).toHaveBeenCalledWith('/diagnostics/firewall/kill_states', {
      filter: '',
      ruleid: 'r1',
    })
    void wrapper
  })

  it('drops a state once confirmed', async () => {
    const { wrapper } = await mountView()
    const drop = wrapper
      .get('tbody tr')
      .findAll('button')
      .find((b) => b.text().startsWith('Drop'))!
    await drop.trigger('click')
    await confirm('Drop')
    expect(postJson).toHaveBeenCalledWith(
      '/diagnostics/firewall/del_state/{stateid}/{creatorid}',
      {},
      { stateid: 'aa', creatorid: '01' }
    )
  })
})
