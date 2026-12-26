import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import AliasTablesView from '../AliasTablesView.vue'

vi.mock('@/lib/api', async (actual) => ({
  ...(await actual<typeof import('@/lib/api')>()),
  getJson: vi.fn(),
  postJson: vi.fn(),
}))
enableAutoUnmount(afterEach)

const entries: Record<string, unknown[]> = {
  bogons: [{ ip: '10.0.0.0/8', in_pass_p: 3, in_pass_b: 2048 }],
  sshlockout: [],
}

beforeEach(() => {
  document.body.innerHTML = ''
  vi.mocked(getJson).mockReset().mockResolvedValue(Object.keys(entries))
  vi.mocked(postJson)
    .mockReset()
    .mockImplementation(async (path, _, params) => {
      if (path !== '/firewall/alias_util/list/{alias}') return { status: 'done' }
      const rows = entries[(params as { alias: string }).alias] ?? []
      return { total: rows.length, rows }
    })
})

async function mountView(path = '/firewall/diagnostics/aliases') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(path)
  const wrapper = mount(AliasTablesView, {
    attachTo: document.body,
    global: { plugins: [createPinia(), router] },
  })
  await flushPromises()
  return { wrapper, router }
}

/** The pages asked for: their table, and the search parameters. */
const listed = () =>
  vi
    .mocked(postJson)
    .mock.calls.filter(([path]) => path === '/firewall/alias_util/list/{alias}')
    .map(([, body, params]) => ({ ...(params as { alias: string }), ...(body as object) }))

describe('AliasTablesView', () => {
  it("lists the first table's entries in upstream's columns", async () => {
    const { wrapper } = await mountView()
    expect(listed()).toEqual([{ alias: 'bogons', current: 1, rowCount: 25 }])
    expect(wrapper.get('caption').text()).toBe('Entries of bogons')
    expect(wrapper.findAll('thead th').map((th) => th.text())).toEqual([
      'IP address',
      'In pass packets',
      'In pass bytes',
      'Out pass packets',
      'Out pass bytes',
      'Actions',
    ])
    const cells = wrapper.findAll('tbody tr').map((tr) => tr.findAll('th, td').map((c) => c.text()))
    expect(cells[0]?.slice(0, 5)).toEqual([
      expect.stringContaining('10.0.0.0/8'),
      '3',
      '2 KiB',
      '–',
      '–',
    ])
  })

  it('shows the table of the URL; an empty one keeps its controls', async () => {
    const { wrapper } = await mountView('/firewall/diagnostics/aliases?table=sshlockout')
    expect(listed().map(({ alias }) => alias)).toEqual(['sshlockout'])
    expect(wrapper.text()).toContain('sshlockout has no entries.')
    expect(wrapper.find('#firewall-alias-tables-table').exists()).toBe(true)
    expect(wrapper.find('input[aria-label="Quick add address"]').exists()).toBe(true)
  })

  it('adds an address to the table shown, then empties the field', async () => {
    const { wrapper } = await mountView()
    const input = wrapper.get('input[aria-label="Quick add address"]')
    await input.setValue(' 192.0.2.1 ')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(postJson).toHaveBeenCalledWith(
      '/firewall/alias_util/add/{alias}',
      { address: '192.0.2.1' },
      { alias: 'bogons' }
    )
    expect((input.element as HTMLInputElement).value).toBe('')
  })

  it('removes an entry without asking', async () => {
    const { wrapper } = await mountView()
    const remove = wrapper.findAll('tbody button').find((b) => b.text().startsWith('Remove'))
    await remove!.trigger('click')
    await flushPromises()
    expect(postJson).toHaveBeenCalledWith(
      '/firewall/alias_util/delete/{alias}',
      { address: '10.0.0.0/8' },
      { alias: 'bogons' }
    )
  })

  it('finds the tables of an address; picking one shows it', async () => {
    const { wrapper, router } = await mountView()
    vi.mocked(postJson).mockResolvedValueOnce({ status: 'ok', matches: ['sshlockout'] })
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Find references')!
      .trigger('click')
    await flushPromises()
    const ip = document.querySelector<HTMLInputElement>('#firewall-alias-references-ip')!
    ip.value = '192.0.2.1'
    ip.dispatchEvent(new Event('input'))
    ip.closest('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
    await flushPromises()
    expect(postJson).toHaveBeenCalledWith('/firewall/alias_util/find_references', {
      ip: '192.0.2.1',
    })
    const match = [...document.querySelectorAll<HTMLElement>('.v-list-item')].find(
      (item) => item.textContent?.trim() === 'sshlockout'
    )
    match!.click()
    await flushPromises()
    expect(router.currentRoute.value.query.table).toBe('sshlockout')
    expect(listed().at(-1)).toEqual({ alias: 'sshlockout', current: 1, rowCount: 25 })
  })

  it('has the firewall search the entries, from the first page', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const { wrapper } = await mountView()
    await wrapper.get('input[type="search"]').setValue('10.0')
    await vi.advanceTimersByTimeAsync(500)
    await flushPromises()
    vi.useRealTimers()
    expect(listed().at(-1)).toEqual({
      alias: 'bogons',
      current: 1,
      rowCount: 25,
      searchPhrase: '10.0',
    })
  })

  it('keeps the entries when only the tables did not load', async () => {
    vi.mocked(getJson).mockRejectedValue(new Error('network'))
    const { wrapper } = await mountView('/firewall/diagnostics/aliases?table=bogons')
    expect(wrapper.findAll('.v-alert[role=alert]')).toHaveLength(1)
    expect(wrapper.get('table').isVisible()).toBe(true)
    expect(wrapper.get('tbody').text()).toContain('10.0.0.0/8')
  })

  it('says once that the tables did not load, and shows the first one after Retry', async () => {
    vi.mocked(getJson).mockRejectedValueOnce(new Error('network'))
    const { wrapper } = await mountView()
    expect(wrapper.findAll('.v-alert[role=alert]')).toHaveLength(1)
    await wrapper.get('.v-alert[role=alert] button').trigger('click')
    await flushPromises()
    expect(wrapper.find('.v-alert[role=alert]').exists()).toBe(false)
    expect(wrapper.get('tbody').text()).toContain('10.0.0.0/8')
  })
})
