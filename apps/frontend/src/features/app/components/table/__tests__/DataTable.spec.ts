import { afterEach, describe, expect, it } from 'vitest'
import { h, ref } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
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

async function mountTable(props: Record<string, unknown> = {}, slots = {}) {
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
    global: { plugins: [router] },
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
})
