import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson, postSearch } from '@/lib/api'
import { shownErrors } from '@/tests/shownErrors'
import { httpError } from '@/tests/apiErrors'
import RulesView from '../RulesView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const row = (uuid: string, fields: Record<string, unknown>) => ({
  uuid,
  enabled: '1',
  log: '0',
  action: 'pass',
  '%action': 'Pass',
  direction: 'in',
  '%direction': 'In',
  quick: '1',
  interface: 'lan',
  '%interface': 'LAN',
  interfacenot: '0',
  'received-on': '',
  ipprotocol: 'inet',
  '%ipprotocol': 'IPv4',
  protocol: 'any',
  source_net: 'any',
  source_not: '0',
  source_port: '',
  destination_net: 'any',
  destination_not: '0',
  destination_port: '',
  gateway: '',
  statetype: 'keep',
  '%statetype': 'keep state',
  tag: '',
  sort_order: '400000.0000100',
  prio_group: '400000',
  category_colors: [],
  ...fields,
})

const generated = {
  uuid: 'ecd3a310894625657c6591b80daa956a',
  action: 'block',
  '%action': 'Block',
  direction: 'in',
  '%direction': 'In',
  description: 'Default deny / state violation rule',
  sort_order: '000001.1000001',
  is_automatic: true,
}
const lanRules = [
  generated,
  row('r-1', {
    sequence: '100',
    description: 'Web',
    source_net: 'lan,webservers',
    source_not: '1',
    destination_port: 'https',
    protocol: 'TCP',
    '%protocol': 'TCP',
    gateway: 'WAN_DHCP',
    '%gateway': 'WAN_DHCP - 10.11.70.1',
    tag: 'web',
  }),
]

beforeEach(() => {
  localStorage.clear()
  vi.mocked(postSearch).mockReset().mockResolvedValue({ rows: lanRules })
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => {
      if (String(path).endsWith('get_interface_list'))
        return {
          floating: { label: 'Floating', items: [{ value: '__floating', label: 'Floating' }] },
          interfaces: {
            label: 'Interfaces',
            items: [
              { value: 'lan', label: 'LAN' },
              { value: 'wan', label: 'WAN' },
            ],
          },
          any: { label: 'Any', items: [{ value: '__any', label: 'All rules' }] },
        }
      if (String(path).endsWith('list_network_select_options'))
        return {
          aliases: { label: 'Aliases', items: { webservers: 'webservers' } },
          networks: { label: 'Networks', items: { lan: 'LAN net' } },
        }
      if (String(path).endsWith('list_port_select_options'))
        return { ports: { label: 'Ports', items: { '': 'any', https: 'HTTPS (443)' } } }
      return { rows: [] }
    })
  vi.mocked(postJson).mockReset().mockResolvedValue({ status: 'ok' })
})

async function mountView(path = '/firewall/rules/lan') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/firewall/rules/:view', component: { template: '<div />' } },
      { path: '/:p(.*)*', component: { template: '<div />' } },
    ],
  })
  await router.push(path)
  const wrapper = mount(RulesView, {
    global: { plugins: [createPinia(), router] },
    attachTo: document.body,
  })
  await flushPromises()
  return { wrapper, router }
}
type Wrapper = Awaited<ReturnType<typeof mountView>>['wrapper']
const ruleRows = (wrapper: Wrapper) =>
  wrapper.findAll('tbody tr').filter((tr) => tr.find('[role="rowheader"]').exists())
const groupTitles = (wrapper: Wrapper) =>
  wrapper.findAll('tr.group-head th[scope="row"]').map((th) => th.text())
const button = (wrapper: Wrapper, text: string) =>
  wrapper.findAll('button').find((b) => b.text() === text)!

/** The answers as before, but for `action`, which fails. */
function failing(action: string) {
  const answer = vi.mocked(getJson).getMockImplementation()!
  vi.mocked(getJson).mockImplementation(async (...args) => {
    if (String(args[0]).endsWith(action)) throw httpError(500)
    return answer(...args)
  })
  return () => vi.mocked(getJson).mockImplementation(answer)
}

describe('RulesView', () => {
  it('lists the view’s rules, the generated ones closed, in upstream’s columns', async () => {
    const { wrapper } = await mountView()
    expect(postSearch).toHaveBeenCalledWith('/firewall/filter/search_rule', { interface: 'lan' })
    expect(wrapper.get('caption').text()).toBe('Firewall rules')
    expect(groupTitles(wrapper)).toEqual(['Automatic rules', 'Interface rules'])
    expect(ruleRows(wrapper).map((tr) => tr.get('[role="rowheader"]').text())).toEqual(['Web'])

    await wrapper.get('tr.group-head button[aria-expanded="false"]').trigger('click')
    const cells = ruleRows(wrapper).map((tr) =>
      [...tr.element.querySelectorAll('td, th')].slice(6).map((c) => c.textContent!.trim())
    )
    expect(cells).toEqual([
      ['*', '*', '*', '*', '*', '*', '*', '*', '*', 'Default deny / state violation rule'],
      [
        'LAN',
        '*',
        'IPv4',
        'TCP',
        '! LAN net, webservers',
        '*',
        '*',
        'HTTPS (443)',
        'WAN_DHCP - 10.11.70.1',
        'Web',
      ],
    ])
  })

  it('shows a rule’s kind, action, direction, match and advanced options as icons', async () => {
    const { wrapper } = await mountView()
    const icons = ruleRows(wrapper)[0]!
      .findAll('i[role="img"][aria-hidden="false"]')
      .map((i) => i.attributes('aria-label'))
    expect(icons).toEqual([
      'Interface rule',
      'Pass',
      'In',
      'First match',
      'Advanced mode enabled\nSet local tag: web',
    ])
  })

  it('warns that an interface without rules of its own blocks what comes in', async () => {
    vi.mocked(postSearch).mockResolvedValue({ rows: [generated] })
    const { wrapper } = await mountView('/firewall/rules/wan')
    expect(wrapper.get('[role="note"]').text()).toContain(
      'No WAN rules have been defined. All incoming connections on this interface will be blocked'
    )
  })

  it('does not warn on an interface with rules, nor on all rules', async () => {
    const { wrapper, router } = await mountView()
    expect(wrapper.find('[role="note"]').exists()).toBe(false)
    vi.mocked(postSearch).mockResolvedValue({ rows: [generated] })
    await router.push('/firewall/rules/all-rules')
    await flushPromises()
    expect(postSearch).toHaveBeenLastCalledWith('/firewall/filter/search_rule', {})
    expect(wrapper.find('[role="note"]').exists()).toBe(false)
  })

  it('moves rules only among their priority group, by drag or "Move here"', async () => {
    const floating = (uuid: string, description: string) =>
      row(uuid, { description, sort_order: '200000.0000100', prio_group: '200000' })
    vi.mocked(postSearch).mockResolvedValue({
      rows: [
        floating('f-1', 'Float one'),
        floating('f-2', 'Float two'),
        row('i-1', { description: 'Web' }),
      ],
    })
    const { wrapper } = await mountView('/firewall/rules/all-rules')
    const named = (name: string) =>
      ruleRows(wrapper).find((tr) => tr.get('[role="rowheader"]').text() === name)!

    await named('Float two').get('[draggable="true"]').trigger('dragstart')
    await named('Web').trigger('dragover')
    expect(named('Web').classes()).not.toContain('row-info')
    await named('Web').trigger('drop')
    await named('Float one').trigger('dragover')
    expect(named('Float one').classes()).toContain('row-info')
    await named('Float one').trigger('drop')
    await flushPromises()
    expect(postJson).toHaveBeenCalledOnce()
    expect(postJson).toHaveBeenCalledWith(
      '/firewall/filter/move_rule_before/{selected_uuids}/{target_uuid}',
      {},
      { selected_uuids: 'f-2', target_uuid: 'f-1' }
    )

    await named('Float two').get('input[type="checkbox"]').trigger('click')
    expect(named('Float one').text()).toContain('Move here')
    expect(named('Web').text()).not.toContain('Move here')
  })

  it('in inspect mode, lists the statistics, and refreshes them', async () => {
    const { wrapper } = await mountView()
    vi.mocked(postSearch).mockResolvedValue({
      rows: [
        row('r-1', { description: 'Web', states: 22, evaluations: 1, packets: 0, bytes: 2048 }),
      ],
    })
    await button(wrapper, 'Inspect').trigger('click')
    await flushPromises()
    expect(postSearch).toHaveBeenLastCalledWith('/firewall/filter/search_rule', {
      interface: 'lan',
      show_all: 1,
    })
    expect(ruleRows(wrapper)[0]!.text()).toContain('22 states')
    expect(ruleRows(wrapper)[0]!.text()).toContain('1 evaluation')
    expect(ruleRows(wrapper)[0]!.text()).not.toContain('packet')

    await button(wrapper, 'Refresh statistics').trigger('click')
    await flushPromises()
    expect(postJson).toHaveBeenCalledWith('/firewall/filter/flush_inspect_cache')
  })

  it.each([
    ['networks', 'list_network_select_options', 'Could not load the networks to choose from.'],
    ['ports', 'list_port_select_options', 'Could not load the ports to choose from.'],
  ])('says why in place of the rules when the %s did not load, until a refresh', async (...row) => {
    const [, action, message] = row
    const recover = failing(action)
    const { wrapper } = await mountView()
    expect(shownErrors(wrapper)).toEqual([expect.stringContaining(message)])
    expect(wrapper.get('table').isVisible()).toBe(false)

    recover()
    await wrapper.get('button[aria-label="Refresh"]').trigger('click')
    await flushPromises()
    expect(shownErrors(wrapper)).toEqual([])
    expect(ruleRows(wrapper)[0]!.text()).toContain('! LAN net, webservers')
    expect(ruleRows(wrapper)[0]!.text()).toContain('HTTPS (443)')
  })

  it('says first why the rules themselves did not load', async () => {
    failing('list_network_select_options')
    vi.mocked(postSearch).mockRejectedValue(httpError(500))
    const { wrapper } = await mountView()
    expect(shownErrors(wrapper)).toEqual([expect.stringContaining('Could not load the rules.')])
  })

  it('says why in place of the view selector when the views did not load, until a refresh', async () => {
    vi.mocked(postSearch).mockResolvedValue({ rows: [generated] })
    const recover = failing('get_interface_list')
    const { wrapper } = await mountView('/firewall/rules/wan')
    expect(shownErrors(wrapper)).toEqual([
      expect.stringContaining('Could not load the interfaces.'),
    ])
    expect(wrapper.find('[role="note"]').exists()).toBe(false)
    // The view's rules stay.
    expect(groupTitles(wrapper)).toEqual(['Automatic rules'])

    const refresh = async () => {
      await wrapper.get('button[aria-label="Refresh"]').trigger('click')
      await flushPromises()
    }
    recover()
    await refresh()
    expect(shownErrors(wrapper)).toEqual([])
    expect(wrapper.get('[role="note"]').text()).toContain('No WAN rules have been defined.')

    // What was loaded before does not stand in for a failed load.
    failing('get_interface_list')
    await refresh()
    expect(shownErrors(wrapper)).toHaveLength(1)
    expect(wrapper.find('[role="note"]').exists()).toBe(false)
  })

  it('does not warn on a view the firewall does not list', async () => {
    vi.mocked(postSearch).mockResolvedValue({ rows: [generated] })
    const { wrapper } = await mountView('/firewall/rules/opt9')
    expect(shownErrors(wrapper)).toEqual([])
    expect(wrapper.find('[role="note"]').exists()).toBe(false)
  })
})
