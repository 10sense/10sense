import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson, postSearch } from '@/lib/api'
import DNatView from '../DNatView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const row = (uuid: string, fields: Record<string, unknown>) => ({
  uuid,
  disabled: '0',
  log: '0',
  interface: 'wan',
  '%interface': 'WAN',
  ipprotocol: 'inet',
  '%ipprotocol': 'IPv4',
  protocol: 'tcp',
  '%protocol': 'TCP',
  'source.network': '',
  'source.port': '',
  'source.not': '0',
  'destination.network': 'wanip',
  'destination.port': 'https',
  'destination.not': '0',
  target: '10.0.0.10',
  'local-port': '',
  prio_group: '400000',
  category_colors: [],
  ...fields,
})

beforeEach(() => {
  localStorage.clear()
  vi.mocked(postSearch)
    .mockReset()
    .mockResolvedValue({
      rows: [
        row('automatic_pf_1', {
          interface: 'lan',
          '%interface': '',
          'destination.network': 'lanip',
          'destination.port': '22',
          target: '',
          nordr: '1',
          prio_group: '100000',
          descr: 'Anti-lockout',
          is_automatic: true,
        }),
        row('r-1', { sequence: '1', descr: 'Web', 'local-port': '8443' }),
        row('r-2', { sequence: '2', descr: 'Mail', disabled: '1', 'destination.port': '' }),
      ],
    })
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => {
      if (String(path).endsWith('list_network_select_options'))
        return {
          networks: {
            label: 'Networks',
            items: { any: 'any', wanip: 'WAN address', lanip: 'LAN address' },
          },
        }
      if (String(path).endsWith('list_port_select_options'))
        return { ports: { label: 'Ports', items: { '': 'any', https: 'HTTPS (443)' } } }
      return { rows: [] }
    })
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'Enabled' })
})

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/firewall/nat/destination-nat')
  const wrapper = mount(DNatView, {
    global: { plugins: [createPinia(), router] },
    attachTo: document.body,
  })
  await flushPromises()
  return wrapper
}
type Wrapper = Awaited<ReturnType<typeof mountView>>
const ruleRows = (wrapper: Wrapper) =>
  wrapper.findAll('tbody tr').filter((tr) => tr.find('[role="rowheader"]').exists())
/** Opens the groups that start closed (the generated and defunct rules'), after checking they do. */
async function openClosed(wrapper: Wrapper, count: number) {
  const closed = wrapper.findAll('tr.group-head button[aria-expanded="false"]')
  expect(closed).toHaveLength(count)
  for (const button of closed) await button.trigger('click')
}

describe('DNatView', () => {
  it("lists the anti-lockout rules first, then the port forwards, in upstream's columns", async () => {
    const wrapper = await mountView()
    expect(wrapper.get('caption').text()).toBe('Destination NAT rules')
    expect(wrapper.findAll('tr.group-head th[scope="row"]').map((th) => th.text())).toEqual([
      'Automatic rules',
      'Interface rules',
    ])
    await openClosed(wrapper, 1)
    const cells = ruleRows(wrapper).map((tr) =>
      [...tr.element.querySelectorAll('td, th')].slice(4).map((c) => c.textContent!.trim())
    )
    expect(cells).toEqual([
      ['lan', 'IPv4', 'TCP', '', 'any', 'LAN address', '22', '', '22', 'Anti-lockout'],
      ['WAN', 'IPv4', 'TCP', '', 'any', 'WAN address', 'HTTPS (443)', '10.0.0.10', '8443', 'Web'],
      // No target port: the destination's, as upstream shows it.
      ['WAN', 'IPv4', 'TCP', '', 'any', 'WAN address', 'any', '10.0.0.10', 'any', 'Mail'],
    ])
  })

  it('keeps a group open or closed while a search hides the groups before it', async () => {
    const wrapper = await mountView()
    expect(wrapper.find('[aria-label="Import CSV"]').exists()).toBe(true)
    const interfaceHead = () =>
      wrapper.findAll('tr.group-head').find((tr) => tr.text().includes('Interface rules'))!
    await interfaceHead().get('button[aria-expanded="true"]').trigger('click')
    expect(interfaceHead().find('button[aria-expanded="false"]').exists()).toBe(true)

    await wrapper.get('input[type="search"]').setValue('Mail')
    expect(wrapper.text()).not.toContain('Automatic rules')
    expect(interfaceHead().find('button[aria-expanded="false"]').exists()).toBe(true)
  })

  it('shows a disabled rule as off, and turns it on as disabled = 0', async () => {
    const wrapper = await mountView()
    const toggle = wrapper.get<HTMLInputElement>('input[aria-label="Enable rule Mail"]')
    expect(toggle.element.checked).toBe(false)
    await toggle.setValue(true)
    await flushPromises()
    expect(postJson).toHaveBeenCalledWith(
      '/firewall/d_nat/toggle_rule/{uuid}/{disabled}',
      {},
      { uuid: 'r-2', disabled: '0' }
    )
  })
})
