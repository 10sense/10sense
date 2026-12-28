import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson, postSearch } from '@/lib/api'
import { shownErrors } from '@/tests/shownErrors'
import { httpError } from '@/tests/apiErrors'
import OptionsSelect from '@/features/app/components/form/OptionsSelect.vue'
import AliasesView from '../AliasesView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const uuid = '6f9f0c4e-1d2b-4a57-9b0e-7c1d2e3f4a5b'
const counters = Object.fromEntries(
  ['eval_nomatch', 'eval_match', 'in_block_p', 'in_block_b', 'in_pass_p', 'in_pass_b'].map(
    (key) => [key, '0']
  )
)

let usages = 0

beforeEach(() => {
  localStorage.clear()
  usages = 0
  vi.mocked(postSearch)
    .mockReset()
    .mockResolvedValue({
      rows: [
        {
          uuid,
          enabled: '1',
          name: 'web',
          type: 'host',
          description: 'Web servers',
          content: '10.0.0.1\n10.0.0.2',
          expire: '',
          current_items: '2',
          last_updated: '2026-12-01T10:00:00.123',
          categories_uuid: ['c1'],
          ...counters,
        },
        {
          uuid: 'bogons',
          enabled: '1',
          name: 'bogons',
          type: 'external',
          description: 'bogon networks (internal)',
          content: '',
          expire: '',
          current_items: '10',
          last_updated: '',
          categories_uuid: [],
          ...counters,
        },
      ],
    })
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => {
      switch (path) {
        case '/firewall/alias/list_categories':
          return { rows: [{ uuid: 'c1', name: 'Servers', color: 'ff0000', used: 1 }] }
        case '/firewall/alias/get_table_size':
          return { size: 1000, used: 600 }
        default:
          return { alias: { geoip: { url: '', usages, address_count: 0, timestamp: null } } }
      }
    })
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'Enabled' })
})

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/firewall/aliases/list')
  const wrapper = mount(AliasesView, { global: { plugins: [createPinia(), router] } })
  await flushPromises()
  return { wrapper, router }
}

const cells = (wrapper: Awaited<ReturnType<typeof mountView>>['wrapper']) =>
  wrapper.findAll('tbody tr').map((tr) => tr.findAll('td').map((c) => c.text()))

/** The answers as before, but for `action`, which fails. */
function failing(action: string) {
  const answer = vi.mocked(getJson).getMockImplementation()!
  vi.mocked(getJson).mockImplementation(async (...args) => {
    if (String(args[0]).endsWith(action)) throw httpError(500)
    return answer(...args)
  })
  return () => vi.mocked(getJson).mockImplementation(answer)
}

describe('AliasesView', () => {
  it("lists the aliases in upstream's columns", async () => {
    const { wrapper } = await mountView()
    expect(wrapper.get('caption').text()).toBe('Firewall aliases')
    expect(wrapper.findAll('thead th').map((th) => th.text())).toEqual([
      '', // the checkboxes
      'Enabled',
      'Name',
      'Type',
      'Description',
      'Content',
      'Expire',
      'Loaded',
      'Last updated',
      'Matched',
      'In block packets',
      'In pass packets',
    ])
    expect(cells(wrapper).map((row) => row.slice(2, 9))).toEqual([
      ['web', 'Host(s)', 'Web servers', '10.0.0.1, 10.0.0.2', '', '2', '2026-12-01 10:00:00'],
      ['bogons', 'External (advanced)', 'bogon networks (internal)', 'dynamic', '', '10', ''],
    ])
    // The category's color after the name.
    expect(wrapper.get('[role="rowheader"] [role="img"]').attributes('aria-label')).toBe('Servers')
    expect(wrapper.text()).toContain('60% (600 of 1,000)')
  })

  it('opens an alias, but not a system one, whose switch is off limits', async () => {
    const { wrapper } = await mountView()
    const [own, system] = wrapper.findAll('tbody tr')
    expect(own!.get('[role="rowheader"] a').attributes('href')).toBe(
      `/firewall/aliases/list/edit/${uuid}`
    )
    expect(system!.find('a').exists()).toBe(false)
    const controls = system!.findAll('input[type="checkbox"]')
    // Its checkbox and its switch.
    expect(controls).toHaveLength(2)
    for (const control of controls) expect(control.attributes('disabled')).toBeDefined()
  })

  it('turns an alias off with its switch', async () => {
    const { wrapper } = await mountView()
    await wrapper.get('tbody tr .v-switch input').setValue(false)
    await flushPromises()
    expect(postJson).toHaveBeenCalledWith(
      '/firewall/alias/toggle_item/{uuid}/{enabled}',
      {},
      { uuid, enabled: '0' }
    )
  })

  it('says when GeoIP aliases have no source', async () => {
    usages = 1
    const { wrapper } = await mountView()
    const link = wrapper
      .findAll('a')
      .find((a) => a.attributes('href') === '/firewall/aliases/geoip')
    expect(link?.text()).toBe('Set the source in GeoIP settings')
  })

  it('offers to add an alias', async () => {
    const { wrapper } = await mountView()
    const add = wrapper.findAll('a').find((a) => a.text() === 'Add alias')
    expect(add?.attributes('href')).toBe('/firewall/aliases/list/create')
  })

  it('asks for the table entries again on Refresh', async () => {
    const { wrapper } = await mountView()
    vi.mocked(getJson).mockClear()
    await wrapper.get('button[aria-label="Refresh"]').trigger('click')
    await flushPromises()
    expect(
      vi
        .mocked(getJson)
        .mock.calls.map(([path]) => path)
        .sort()
    ).toEqual(['/firewall/alias/get_table_size', '/firewall/alias/list_categories'])
  })

  it('says why in place of the category filter when the categories did not load', async () => {
    const recover = failing('list_categories')
    const { wrapper } = await mountView()
    const dots = () => wrapper.findAll('[role="rowheader"] i[role="img"]')
    const filter = () =>
      wrapper
        .findAllComponents(OptionsSelect)
        .find((select) => select.props('id') === 'firewall-aliases-categories')
    const refresh = async () => {
      await wrapper.get('button[aria-label="Refresh"]').trigger('click')
      await flushPromises()
    }
    expect(shownErrors(wrapper)).toEqual([
      expect.stringContaining('Could not load the categories.'),
    ])
    expect(cells(wrapper)).toHaveLength(2)
    expect(dots()).toHaveLength(0)

    recover()
    await refresh()
    expect(shownErrors(wrapper)).toEqual([])
    expect(dots()).toHaveLength(1)

    // Also after an earlier load; what was chosen stays chosen.
    filter()!.vm.$emit('update:modelValue', ['c1'])
    failing('list_categories')
    await refresh()
    expect(shownErrors(wrapper)).toHaveLength(1)
    expect(dots()).toHaveLength(0)
    expect(filter()!.props('modelValue')).toEqual(['c1'])
  })
})
