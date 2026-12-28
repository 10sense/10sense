import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson, postSearch } from '@/lib/api'
import { shownErrors } from '@/tests/shownErrors'
import { httpError } from '@/tests/apiErrors'
import OptionsSelect from '@/features/app/components/form/OptionsSelect.vue'
import OneToOneView from '../OneToOneView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const servers = { uuid: 'c1', name: 'Servers', color: '#ff0000' }
const row = (uuid: string, fields: Record<string, unknown>) => ({
  uuid,
  enabled: '1',
  log: '0',
  prio_group: '400000',
  interface: 'wan',
  '%interface': 'WAN',
  type: 'binat',
  '%type': 'BINAT',
  external: '203.0.113.10',
  source_not: '0',
  source_net: '10.0.0.10',
  destination_not: '0',
  destination_net: 'any',
  category_colors: [],
  ...fields,
})

beforeEach(() => {
  localStorage.clear()
  vi.mocked(postSearch)
    .mockReset()
    .mockResolvedValue({
      rows: [
        row('r-1', { sequence: '1', description: 'Web', category_colors: [servers] }),
        row('r-2', {
          sequence: '2',
          description: 'Mail',
          destination_not: '1',
          destination_net: 'lan',
        }),
        row('r-3', { sequence: '3', description: '', enabled: '0' }),
        row('r-4', { sequence: '4', description: 'Gone', prio_group: '600000' }),
      ],
    })
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) =>
      path === '/firewall/one_to_one/list_categories'
        ? { rows: [{ ...servers, used: 1 }] }
        : { networks: { label: 'Networks', items: { any: 'any', lan: 'LAN net' } } }
    )
  vi.mocked(postJson).mockReset().mockResolvedValue({ status: 'ok' })
})

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/firewall/nat/one-to-one')
  const wrapper = mount(OneToOneView, {
    global: { plugins: [createPinia(), router] },
    attachTo: document.body,
  })
  await flushPromises()
  return { wrapper, router }
}
type Wrapper = Awaited<ReturnType<typeof mountView>>['wrapper']

const groupTitles = (wrapper: Wrapper) =>
  wrapper.findAll('tr.group-head th[scope="row"]').map((th) => th.text())
const ruleRows = (wrapper: Wrapper) =>
  wrapper.findAll('tbody tr').filter((tr) => tr.find('[role="rowheader"]').exists())
/** Opens the groups that start closed (the generated and defunct rules'), after checking they do. */
async function openClosed(wrapper: Wrapper, count: number) {
  const closed = wrapper.findAll('tr.group-head button[aria-expanded="false"]')
  expect(closed).toHaveLength(count)
  for (const button of closed) await button.trigger('click')
}

/** The answers as before, but for `action`, which fails. */
function failing(action: string) {
  const answer = vi.mocked(getJson).getMockImplementation()!
  vi.mocked(getJson).mockImplementation(async (...args) => {
    if (String(args[0]).endsWith(action)) throw httpError(500)
    return answer(...args)
  })
  return () => vi.mocked(getJson).mockImplementation(answer)
}

describe('OneToOneView', () => {
  it("lists the rules in upstream's columns, under their buckets", async () => {
    const { wrapper } = await mountView()
    expect(wrapper.get('caption').text()).toBe('One-to-one NAT rules')
    expect(groupTitles(wrapper)).toEqual(['Interface rules', 'Rules on missing interfaces'])
    await openClosed(wrapper, 1)
    const cells = ruleRows(wrapper).map((tr) =>
      [...tr.element.querySelectorAll('td, th')].slice(5).map((c) => c.textContent!.trim())
    )
    expect(cells).toEqual([
      ['WAN', 'BINAT', '203.0.113.10', '10.0.0.10', 'any', 'Web'],
      ['WAN', 'BINAT', '203.0.113.10', '10.0.0.10', '! LAN net', 'Mail'],
      ['WAN', 'BINAT', '203.0.113.10', '10.0.0.10', 'any', '#3'],
      ['WAN', 'BINAT', '203.0.113.10', '10.0.0.10', 'any', 'Gone'],
    ])
    expect(ruleRows(wrapper)[0]!.get('[role="rowheader"] a').attributes('href')).toBe(
      '/firewall/nat/one-to-one/edit/r-1'
    )
  })

  it('searches every listed field, skipping the ones that are not text', async () => {
    vi.mocked(postSearch).mockResolvedValue({
      rows: [
        row('r-1', { sequence: '1', description: 'Web', note: null, hits: 3, tags: ['a'] }),
        row('r-2', { sequence: '2', description: 'Mail', destination_net: 'lan' }),
      ],
    })
    const { wrapper } = await mountView()
    await wrapper.get('input[type="search"]').setValue('LAN')
    expect(ruleRows(wrapper).map((tr) => tr.get('[role="rowheader"]').text())).toEqual(['Mail'])
  })

  it('groups runs of rules by category when asked', async () => {
    const { wrapper } = await mountView()
    await wrapper.get('#firewall-one-to-one-group-by-category').setValue(true)
    expect(groupTitles(wrapper)).toEqual([
      'Interface rules: Servers',
      'Interface rules',
      'Rules on missing interfaces',
    ])
    expect(localStorage.getItem('10sense.firewall.firewall-one-to-one.group-by-category')).toBe(
      'true'
    )
  })

  it('turns a rule off with its switch and its logging on with its bell', async () => {
    const { wrapper } = await mountView()
    vi.mocked(postJson).mockResolvedValueOnce({ result: 'Disabled', changed: true })
    await wrapper.get('input[aria-label="Enable rule Web"]').setValue(false)
    await flushPromises()
    expect(postJson).toHaveBeenCalledWith(
      '/firewall/one_to_one/toggle_rule/{uuid}/{enabled}',
      {},
      { uuid: 'r-1', enabled: '0' }
    )
    const bell = wrapper.get('button[aria-label="Log packets for Mail"]')
    expect(bell.attributes('aria-pressed')).toBe('false')
    await bell.trigger('click')
    await flushPromises()
    expect(postJson).toHaveBeenCalledWith(
      '/firewall/one_to_one/toggle_rule_log/{uuid}/{log}',
      {},
      { uuid: 'r-2', log: '1' }
    )
  })

  it('moves the chosen rules, in the order chosen, with "Move here"', async () => {
    const { wrapper } = await mountView()
    const boxes = () => ruleRows(wrapper).map((tr) => tr.get('input[type="checkbox"]'))
    await boxes()[2]!.trigger('click')
    await boxes()[1]!.trigger('click')
    const here = ruleRows(wrapper)[0]!
      .findAll('button')
      .find((b) => b.text().includes('Move here'))!
    expect(here).toBeDefined()
    expect(here.text()).toContain('Move here')
    expect(here.text()).toContain('move 2 rules before "Web"')
    // Not on the chosen rules themselves.
    expect(ruleRows(wrapper)[1]!.text()).not.toContain('Move here')
    await here.trigger('click')
    await flushPromises()
    expect(postJson).toHaveBeenCalledWith(
      '/firewall/one_to_one/move_rule_before/{selected_uuids}/{target_uuid}',
      {},
      { selected_uuids: 'r-3,r-2', target_uuid: 'r-1' }
    )
  })

  it('moves a rule by dragging its handle onto another, marking where it goes', async () => {
    const { wrapper } = await mountView()
    const [first, , third] = ruleRows(wrapper)
    const handle = third!.get('[draggable="true"]')
    await handle.trigger('dragstart')
    await first!.trigger('dragover')
    expect(ruleRows(wrapper)[0]!.classes()).toContain('row-info')
    await first!.trigger('drop')
    await flushPromises()
    expect(postJson).toHaveBeenCalledWith(
      '/firewall/one_to_one/move_rule_before/{selected_uuids}/{target_uuid}',
      {},
      { selected_uuids: 'r-3', target_uuid: 'r-1' }
    )
    expect(ruleRows(wrapper)[0]!.classes()).not.toContain('row-info')
  })

  it('offers to add a rule', async () => {
    const { wrapper } = await mountView()
    const add = wrapper.findAll('a').find((a) => a.text() === 'Add rule')
    expect(add?.attributes('href')).toBe('/firewall/nat/one-to-one/create')
  })

  it('asks for the networks its columns name, and not for ports', async () => {
    await mountView()
    const asked = vi.mocked(getJson).mock.calls.map(([path]) => path)
    expect(asked).toContain('/firewall/one_to_one/list_network_select_options')
    expect(asked).not.toContain('/firewall/one_to_one/list_port_select_options')
  })

  it('says why in place of the category filter when the categories did not load', async () => {
    const recover = failing('list_categories')
    const { wrapper } = await mountView()
    expect(shownErrors(wrapper)).toEqual([
      expect.stringContaining('Could not load the categories.'),
    ])
    // The rules stay.
    expect(ruleRows(wrapper)[0]!.text()).toContain('Web')

    const refresh = () => wrapper.get('button[aria-label="Refresh"]').trigger('click')
    recover()
    await refresh()
    await flushPromises()
    expect(shownErrors(wrapper)).toEqual([])
    const filter = wrapper.findComponent(OptionsSelect)
    expect(filter.props('options')).toEqual([{ value: 'c1', label: 'Servers' }])

    // Also after an earlier load; what was chosen stays chosen.
    filter.vm.$emit('update:modelValue', ['c1'])
    failing('list_categories')
    await refresh()
    await flushPromises()
    expect(shownErrors(wrapper)).toHaveLength(1)
    expect(wrapper.findComponent(OptionsSelect).props('modelValue')).toEqual(['c1'])
  })
})
