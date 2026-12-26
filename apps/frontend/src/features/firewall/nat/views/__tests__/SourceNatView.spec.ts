import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson, postSearch } from '@/lib/api'
import { text } from '@shared/i18n/message'
import { useSourceNatStore } from '../../stores/sourceNat'
import SourceNatView from '../SourceNatView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

let mode = 'automatic'
const generated = (uuid: string, fields: Record<string, unknown>) => ({
  uuid,
  enabled: '1',
  interface: 'wan',
  '%interface': '',
  ipprotocol: 'inet',
  '%ipprotocol': 'IPv4',
  protocol: 'any',
  source_net: 'lan,127.0.0.0/8',
  is_automatic: true,
  prio_group: '500000',
  category_colors: [],
  ...fields,
})

beforeEach(() => {
  localStorage.clear()
  mode = 'automatic'
  vi.mocked(postSearch)
    .mockReset()
    .mockImplementation(async () => ({
      rows:
        mode === 'automatic'
          ? [
              generated('automatic_isakmp_wan', {
                sequence: '1',
                destination_port: '500',
                staticnatport: '1',
                description: 'Auto created rule for ISAKMP',
              }),
              generated('automatic_wan', { sequence: '2', description: 'Auto created rule' }),
            ]
          : [],
    }))
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => {
      switch (path) {
        case '/firewall/source_nat/get':
          return {
            filter: {
              general: {
                snat_mode: Object.fromEntries(
                  ['automatic', 'hybrid', 'advanced', 'disabled'].map((key) => [
                    key,
                    { value: key, selected: key === mode ? 1 : 0 },
                  ])
                ),
              },
            },
          }
        case '/firewall/source_nat/list_network_select_options':
          return { networks: { label: 'Networks', items: { any: 'any', lan: 'LAN network' } } }
        case '/firewall/source_nat/list_port_select_options':
          return { ports: { label: 'Ports', items: { '': 'any', isakmp: 'ISAKMP (500)' } } }
        default:
          return { rows: [] }
      }
    })
  vi.mocked(postJson).mockReset()
})

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/firewall/nat/source-nat')
  const wrapper = mount(SourceNatView, {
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
const has = (wrapper: Wrapper, text: string) =>
  wrapper.findAll('a, button').some((el) => el.text() === text)

describe('SourceNatView', () => {
  it('lists the generated rules in automatic mode, read only, in upstream’s columns', async () => {
    const wrapper = await mountView()
    expect(wrapper.get('caption').text()).toBe('Source NAT rules')
    expect(wrapper.find('tr.group-head').text()).toContain('Automatic rules')
    await openClosed(wrapper, 1)
    const cells = ruleRows(wrapper).map((tr) =>
      [...tr.element.querySelectorAll('td, th')].slice(4).map((c) => c.textContent!.trim())
    )
    expect(cells).toEqual([
      [
        'wan',
        'IPv4',
        'any',
        'LAN network, 127.0.0.0/8',
        'any',
        '',
        '500',
        'Interface address',
        'any',
        'Auto created rule for ISAKMP',
      ],
      [
        'wan',
        'IPv4',
        'any',
        'LAN network, 127.0.0.0/8',
        'any',
        '',
        'any',
        'Interface address',
        'any',
        'Auto created rule',
      ],
    ])
    expect(ruleRows(wrapper)[0]!.find('a').exists()).toBe(false)
    expect(has(wrapper, 'Add rule')).toBe(false)
    expect(has(wrapper, 'Manage')).toBe(false)
    // Upstream's CSV is the configured rules, which this mode leaves alone.
    expect(wrapper.find('[aria-label="Import CSV"]').exists()).toBe(false)
    expect(wrapper.find('[aria-label="Export as CSV"]').exists()).toBe(false)
  })

  it('offers to add and manage rules in manual mode', async () => {
    mode = 'advanced'
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('No source NAT rules yet.')
    const add = wrapper.findAll('a').find((a) => a.text() === 'Add rule')
    expect(add?.attributes('href')).toBe('/firewall/nat/source-nat/create')
  })

  it('says that source NAT is off, with no list, when disabled', async () => {
    mode = 'disabled'
    const wrapper = await mountView()
    expect(wrapper.get('[role="note"]').text()).toContain('Source NAT is disabled')
    expect(wrapper.find('table').exists()).toBe(false)
    // The mode can still be changed.
    expect(wrapper.find('#firewall-source-nat-mode-snat_mode').exists()).toBe(true)
  })

  it('keeps the rules when the mode could not be loaded again', async () => {
    const wrapper = await mountView()
    const store = useSourceNatStore()
    store.mode.loadError = [text('Could not load the mode.')]
    await flushPromises()
    expect(wrapper.findAll('.v-alert[role=alert]').map((a) => a.text())).toEqual([
      expect.stringContaining('Could not load the mode.'),
    ])
    expect(wrapper.find('tr.group-head').isVisible()).toBe(true)
  })

  it('says in place of the rules that they did not load, and keeps the mode', async () => {
    vi.mocked(postSearch).mockRejectedValueOnce(new Error('network'))
    const wrapper = await mountView()
    expect(wrapper.findAll('.v-alert[role=alert]')).toHaveLength(1)
    expect(wrapper.find('#firewall-source-nat-mode-snat_mode').exists()).toBe(true)
    await wrapper.get('.v-alert[role=alert] button').trigger('click')
    await flushPromises()
    expect(wrapper.find('.v-alert[role=alert]').exists()).toBe(false)
    expect(wrapper.find('tr.group-head').isVisible()).toBe(true)
  })
})
