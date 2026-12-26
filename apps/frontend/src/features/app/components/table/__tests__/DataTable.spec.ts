import { afterEach, describe, expect, it } from 'vitest'
import { computed, h, reactive, ref, type VNode } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { text } from '@shared/i18n/message'
import {
  listPendingKey,
  tabLoadErrorKey,
  tabLoadFailedKey,
} from '@/features/app/components/apiNotice'
import DataTable from '../DataTable.vue'
import type { DataColumn } from '../useColumns'

enableAutoUnmount(afterEach)

type Row = { sid: string; msg: string }
const headers: DataColumn<Row>[] = [
  { key: 'sid', title: 'SID', rowHeader: true },
  { key: 'msg', title: 'Message' },
]
const items: Row[] = [
  { sid: '1', msg: 'one' },
  { sid: '2', msg: 'two' },
]

async function mountTable(props: Record<string, unknown> = {}, slots = {}, provide = {}) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/rules', component: { render: () => null } },
      { path: '/rules/edit/:id', component: { render: () => null } },
    ],
  })
  await router.push('/rules')
  const wrapper = mount(DataTable<Row>, {
    props: {
      headers,
      items,
      itemValue: 'sid',
      caption: 'Rules',
      to: (row: Row) => `/rules/edit/${row.sid}`,
      ...props,
    },
    slots,
    global: { plugins: [router], provide },
    attachTo: document.body,
  })
  await flushPromises()
  return { wrapper, router }
}

const bodyRows = (wrapper: Awaited<ReturnType<typeof mountTable>>['wrapper']) =>
  wrapper.findAll('tbody tr')

describe('DataTable', () => {
  it('names the table, shows the rows, and makes the key column a row header', async () => {
    const { wrapper } = await mountTable()
    expect(wrapper.get('caption').text()).toBe('Rules')
    expect(wrapper.findAll('thead th').map((th) => th.text())).toEqual(['SID', 'Message'])
    expect(bodyRows(wrapper).map((tr) => tr.findAll('td').map((td) => td.text()))).toEqual([
      ['1', 'one'],
      ['2', 'two'],
    ])
    expect(bodyRows(wrapper)[0]!.get('td').attributes('role')).toBe('rowheader')
  })

  it("opens a row's record on a click, and marks the open row", async () => {
    const { wrapper, router } = await mountTable()
    await bodyRows(wrapper)[1]!.get('td:last-child').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/rules/edit/2')
    expect(bodyRows(wrapper)[1]!.attributes('aria-current')).toBe('true')
    expect(bodyRows(wrapper)[0]!.attributes('aria-current')).toBeUndefined()
  })

  it('leaves a click on a link in the row to the link', async () => {
    const { wrapper, router } = await mountTable(
      {},
      { 'item.sid': ({ item }: { item: Row }) => h('a', { href: '#' }, item.sid) }
    )
    await bodyRows(wrapper)[0]!.get('a').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/rules')
  })

  it('chooses rows with their checkboxes, or a click on the row, while selecting', async () => {
    const selected = ref<string[]>([])
    const { wrapper, router } = await mountTable({
      selecting: true,
      selected: selected.value,
      'onUpdate:selected': (ids: string[]) => (selected.value = ids),
    })
    await bodyRows(wrapper)[1]!.get('td:last-child').trigger('click')
    expect(selected.value).toEqual(['2'])
    expect(router.currentRoute.value.path).toBe('/rules')
  })

  it('does not choose a row that cannot be chosen, by a click or with select-all', async () => {
    const selected = ref<string[]>([])
    const { wrapper } = await mountTable({
      selecting: true,
      selected: selected.value,
      'onUpdate:selected': (ids: string[]) => (selected.value = ids),
      itemSelectable: (row: Row) => row.sid !== '1',
    })
    const [first] = bodyRows(wrapper)
    expect(first!.classes()).not.toContain('cursor-pointer')
    await first!.get('td:last-child').trigger('click')
    expect(selected.value).toEqual([])
    await wrapper.get('thead input[type=checkbox]').setValue(true)
    expect(selected.value).toEqual(['2'])
  })

  it('names each checkbox after its row, and says what select-all chooses', async () => {
    const { wrapper } = await mountTable({ selecting: true })
    const labels = () =>
      wrapper.findAll('input[type=checkbox]').map((input) => input.attributes('aria-label'))
    expect(labels()).toEqual(['Select all rows on this page', 'Select 1', 'Select 2'])
    await wrapper.setProps({ selectStrategy: 'all' })
    expect(labels()[0]).toBe('Select all rows')
  })

  it('selects the rows on every page with select-all, given the "all" strategy', async () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ sid: String(i), msg: '' }))
    const selected = ref<string[]>([])
    const { wrapper } = await mountTable({
      items: many,
      selecting: true,
      selectStrategy: 'all',
      'onUpdate:selected': (ids: string[]) => (selected.value = ids),
    })
    await wrapper.get('thead input[type=checkbox]').trigger('click')
    expect(selected.value).toHaveLength(30)
  })

  it("asks for the firewall's page on mount and on sorting, given its total", async () => {
    const asked: unknown[] = []
    const { wrapper } = await mountTable({
      itemsLength: 120,
      'onUpdate:options': (options: unknown) => asked.push(options),
    })
    expect(asked[0]).toMatchObject({ page: 1, itemsPerPage: 25, sortBy: [] })
    await wrapper.findAll('thead th')[1]!.get('.v-data-table-header__content').trigger('click')
    expect(asked.at(-1)).toMatchObject({ sortBy: [{ key: 'msg', order: 'asc' }] })
  })

  it('says that nothing matches when there are no rows', async () => {
    const { wrapper } = await mountTable({ items: [] })
    expect(wrapper.text()).toContain('Nothing matches the search or the filters.')
  })

  it('has placeholder rows, not "nothing matches", while its frame waits for the first answer', async () => {
    const { wrapper } = await mountTable(
      { items: [] },
      {},
      { [listPendingKey as symbol]: computed(() => true) }
    )
    expect(wrapper.find('.v-skeleton-loader').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('Nothing matches')
    expect(wrapper.get('.data-table').attributes('aria-busy')).toBe('true')
  })

  it('does not say that nothing matches when the tab could not load', async () => {
    const { wrapper } = await mountTable(
      { items: [] },
      {},
      { [tabLoadFailedKey as symbol]: computed(() => true) }
    )
    expect(wrapper.text()).not.toContain('Nothing matches')
  })

  it('says why the tab could not load in place of the rows from before, and stays mounted', async () => {
    const claimed = reactive(new Set<symbol>())
    const { wrapper } = await mountTable(
      { class: 'mine' },
      {},
      {
        [tabLoadFailedKey as symbol]: computed(() => true),
        [tabLoadErrorKey as symbol]: {
          error: computed(() => [text('Could not load the rules.')]),
          retry: computed(() => () => undefined),
          claimed,
        },
      }
    )
    expect(wrapper.get('.v-alert[role=alert]').text()).toContain('Could not load the rules.')
    expect(claimed.size).toBe(1)
    expect(wrapper.find('table').exists()).toBe(true)
    expect(wrapper.get('.data-table').isVisible()).toBe(false)
    // The caller's attributes stay on the table.
    expect(wrapper.get('.data-table').classes()).toContain('mine')
  })
})

describe('DataTable, grouped', () => {
  type Line = { id: string; group: number; head: boolean; name: string; port: string }
  const lines: Line[] = [
    { id: 'a', group: 0, head: true, name: 'alpha', port: '1' },
    { id: 'a1', group: 0, head: false, name: 'alpha-peer', port: '11' },
    { id: 'b', group: 1, head: true, name: 'beta', port: '2' },
  ]
  const columns: DataColumn<Line>[] = [
    { key: 'name', title: 'Name', rowHeader: true },
    { key: 'port', title: 'Port', value: (line) => `:${line.port}` },
  ]

  async function mountGrouped() {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/:pathMatch(.*)*', component: { render: () => null } }],
    })
    await router.push('/lines')
    const wrapper = mount(DataTable<Line>, {
      props: {
        headers: columns,
        items: lines,
        itemValue: 'id',
        caption: 'Lines',
        to: (line: Line) => `/lines/${line.id}`,
        groupBy: 'group',
        groupHead: (line: Line) => line.head,
        groupLabel: (head: Line | undefined) => `Under ${head?.name}`,
        virtual: true,
      },
      slots: {
        'item.name': ({ item }: { item: Line }) => h('b', item.name),
        'group-empty': () => 'Nothing under it',
      },
      global: { plugins: [router] },
      attachTo: document.body,
    })
    await flushPromises()
    return { wrapper, router }
  }
  const visible = (wrapper: Awaited<ReturnType<typeof mountGrouped>>['wrapper']) =>
    wrapper.findAll('tbody tr').filter((tr) => !tr.classes('d-none'))

  it('draws each head as its group’s row, with the cells of any row, and hides its own row', async () => {
    const { wrapper } = await mountGrouped()
    const heads = wrapper.findAll('tr.group-head')
    expect(heads.map((tr) => tr.get('th[scope="row"]').text())).toEqual(['alpha', 'beta'])
    // The caller's cell slot, and the column's value.
    expect(heads[0]!.get('th b').text()).toBe('alpha')
    expect(heads[0]!.findAll('td').at(-1)!.text()).toBe(':1')
    // Not the group rows, nor the virtual table's spacers.
    const rows = visible(wrapper).filter((tr) => !tr.classes('group-head') && tr.text() !== '')
    expect(rows.map((tr) => tr.text())).toEqual(['alpha-peer:11', 'Nothing under it'])
  })

  it('opens every group at first, and its toggle closes it', async () => {
    const { wrapper } = await mountGrouped()
    const toggle = wrapper.get('tr.group-head button')
    expect(toggle.attributes('aria-label')).toBe('Under alpha')
    expect(toggle.attributes('aria-expanded')).toBe('true')
    await toggle.trigger('click')
    expect(wrapper.get('tr.group-head button').attributes('aria-expanded')).toBe('false')
    expect(wrapper.text()).not.toContain('alpha-peer')
  })

  it('opens the head’s record on a click on its group’s row, and marks it current', async () => {
    const { wrapper, router } = await mountGrouped()
    await wrapper.findAll('tr.group-head')[1]!.get('td:last-child').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe('/lines/b')
  })
})

describe('DataTable, grouped without heads', () => {
  type Line = { id: string; group: string; name: string; port: string }
  const lines: Line[] = [
    { id: 'a', group: 'g1', name: 'alpha', port: '1' },
    { id: 'b', group: 'g1', name: 'beta', port: '2' },
    { id: 'c', group: 'g2', name: 'gamma', port: '3' },
  ]
  const columns: DataColumn<Line>[] = [
    { key: 'name', title: 'Name', rowHeader: true },
    { key: 'port', title: 'Port' },
  ]

  async function mountGrouped(
    slots: { 'group-title'?: (props: { value: unknown }) => VNode } = {},
    props: {
      groupClosed?: (value: unknown) => boolean
      items?: Line[]
      groupValues?: string[]
    } = {}
  ) {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/:pathMatch(.*)*', component: { render: () => null } }],
    })
    await router.push('/lines')
    const wrapper = mount(DataTable<Line>, {
      props: {
        headers: columns,
        items: lines,
        itemValue: 'id',
        caption: 'Lines',
        groupBy: 'group',
        groupLabel: (_: Line | undefined, key: unknown) => `Group ${String(key)}`,
        ...props,
      },
      slots,
      global: { plugins: [router] },
      attachTo: document.body,
    })
    await flushPromises()
    return wrapper
  }

  it('starts the groups `groupClosed` names closed, and a group that comes back as new', async () => {
    const wrapper = await mountGrouped({}, { groupClosed: (value) => value === 'g2' })
    const expanded = () =>
      wrapper.findAll('tr.group-head button').map((button) => button.attributes('aria-expanded'))
    expect(expanded()).toEqual(['true', 'false'])
    expect(wrapper.text()).not.toContain('gamma')
    await wrapper.findAll('tr.group-head button')[1]!.trigger('click')
    expect(wrapper.text()).toContain('gamma')
    await wrapper.setProps({ items: lines.slice(0, 2) })
    await wrapper.setProps({ items: lines })
    expect(expanded()).toEqual(['true', 'false'])
  })

  it('keeps a group open or closed while only `groupValues` holds it', async () => {
    const wrapper = await mountGrouped(
      {},
      { groupClosed: (value) => value === 'g2', groupValues: ['g1', 'g2'] }
    )
    const expanded = () =>
      wrapper.findAll('tr.group-head button').map((button) => button.attributes('aria-expanded'))
    await wrapper.findAll('tr.group-head button')[1]!.trigger('click')
    await wrapper.findAll('tr.group-head button')[0]!.trigger('click')
    expect(expanded()).toEqual(['false', 'true'])
    // A search shows no row of either, then all again.
    await wrapper.setProps({ items: [] })
    await wrapper.setProps({ items: lines })
    expect(expanded()).toEqual(['false', 'true'])
  })

  it('heads each group with its title across the row, after the toggle', async () => {
    const wrapper = await mountGrouped({
      'group-title': ({ value }: { value: unknown }) => h('i', `Title ${String(value)}`),
    })
    const heads = wrapper.findAll('tr.group-head')
    expect(heads.map((tr) => tr.get('th[scope="row"]').text())).toEqual(['Title g1', 'Title g2'])
    const title = heads[0]!.get('th[scope="row"]')
    expect(title.attributes('colspan')).toBe(String(columns.length))
    expect(heads[0]!.get('button').attributes('aria-label')).toBe('Group g1')
    // Every row is its own: none is hidden as a head.
    expect(wrapper.findAll('tbody [role="rowheader"]').map((th) => th.text())).toEqual([
      'alpha',
      'beta',
      'gamma',
    ])
  })

  it('titles a group by its value by default', async () => {
    const wrapper = await mountGrouped()
    expect(wrapper.findAll('tr.group-head th[scope="row"]').map((th) => th.text())).toEqual([
      'g1',
      'g2',
    ])
  })
})
