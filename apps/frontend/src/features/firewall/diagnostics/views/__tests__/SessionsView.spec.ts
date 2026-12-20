import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import SessionsView from '../SessionsView.vue'

vi.mock('@/lib/api', async (actual) => ({
  ...(await actual<typeof import('@/lib/api')>()),
  getJson: vi.fn(),
  postJson: vi.fn(),
}))
enableAutoUnmount(afterEach)

const uuid = '0d5ac3e1-4a5c-4b7e-9c55-2c1f3c8e8a10'

beforeEach(() => {
  document.body.innerHTML = ''
  vi.mocked(getJson).mockReset().mockResolvedValue({ items: [] })
  vi.mocked(postJson)
    .mockReset()
    .mockResolvedValue({
      total: 1,
      rows: [
        {
          proto: 'tcp',
          dir: 'in',
          src_addr: '10.0.0.2',
          src_port: '5000',
          dst_addr: '2001:db8::1',
          dst_port: '443',
          gw_addr: '192.0.2.254',
          gw_port: '443',
          state: 'ESTABLISHED:ESTABLISHED',
          age: 7668,
          expire: 86399,
          pkts: 1200,
          bytes: 2048,
          avg: 3,
          rule: '12',
          label: uuid,
          descr: 'Allow LAN',
        },
      ],
    })
})

async function mountView(path = '/firewall/diagnostics/sessions') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(path)
  const wrapper = mount(SessionsView, {
    attachTo: document.body,
    global: { plugins: [createPinia(), router] },
  })
  await flushPromises()
  return wrapper
}

describe('SessionsView', () => {
  it("lists the sessions in upstream's columns, the counts and Gateway hidden", async () => {
    const wrapper = await mountView('/firewall/diagnostics/sessions?rule=r1')
    expect(postJson).toHaveBeenCalledWith('/diagnostics/firewall/query_pf_top', {
      current: 1,
      rowCount: 25,
      ruleid: 'r1',
    })
    expect(wrapper.findAll('thead th').map((th) => th.text())).toEqual([
      'Dir',
      'Proto',
      'Source',
      'Destination',
      'State',
      'Rule',
    ])
    const row = wrapper.get('tbody tr')
    expect(row.findAll('th, td').map((c) => c.text())).toEqual([
      '',
      'tcp',
      '10.0.0.2:5000',
      '2001:db8::1:[443]',
      'ESTABLISHED:ESTABLISHED',
      'Allow LAN',
    ])
    expect(row.find('[aria-label="In"]').exists()).toBe(true)
    expect(row.findAll('a').at(-1)!.attributes('href')).toBe(
      `/firewall/rules/all-rules/edit/${uuid}`
    )
  })

  it('opens a session in its drawer, keeping the query', async () => {
    const wrapper = await mountView('/firewall/diagnostics/sessions?rule=r1')
    expect(wrapper.get('tbody tr a').attributes('href')).toBe(
      `/firewall/diagnostics/sessions/edit/${encodeURIComponent('tcp~in~10.0.0.2~5000~2001:db8::1~443')}?rule=r1`
    )
  })

  it('names its search after what the firewall matches', async () => {
    const wrapper = await mountView()
    expect(wrapper.find('input[aria-label="Search by address, network or text"]').exists()).toBe(
      true
    )
  })
})
