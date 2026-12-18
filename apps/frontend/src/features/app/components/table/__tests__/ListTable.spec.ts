import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { mount } from '@vue/test-utils'
import ListTable from '../ListTable.vue'

const push = vi.fn()
const params = ref<Record<string, string>>({})
vi.mock('vue-router', () => ({
  useRouter: () => ({ push }),
  useRoute: () => ({ params: params.value }),
}))

interface Row {
  id: string
  name: string
}
const rows: Row[] = [
  { id: 'a', name: 'Alpha' },
  { id: 'b', name: 'Beta' },
]

function mountTable(props: Record<string, unknown> = {}) {
  const Host = defineComponent({
    setup: () => () =>
      h(
        ListTable<Row>,
        {
          caption: 'Things',
          rows,
          rowKey: (r: Row) => r.id,
          to: (r: Row) => `/things/${r.id}`,
          ...props,
        },
        {
          header: () => h('th', { scope: 'col' }, 'Name'),
          row: ({ row, to }: { row: Row; to: unknown }) => [
            h('td', { role: 'rowheader' }, [
              h('a', { href: '#', 'data-to': String(to) }, row.name),
            ]),
            h('td', [h('button', { type: 'button' }, 'go')]),
          ],
        }
      ),
  })
  return mount(Host)
}

describe('ListTable', () => {
  beforeEach(() => {
    push.mockClear()
    params.value = {}
  })

  it('renders the caption, the header and a row per item', () => {
    const wrapper = mountTable()
    expect(wrapper.find('caption').text()).toBe('Things')
    expect(wrapper.find('thead th[scope="col"]').text()).toBe('Name')
    const body = wrapper.findAll('tbody tr')
    expect(body).toHaveLength(2)
    expect(body[1]!.find('[role="rowheader"]').text()).toBe('Beta')
  })

  it('opens the row on a click on the row, not on a control in it', async () => {
    const wrapper = mountTable()
    const [first, second] = wrapper.findAll('tbody tr')
    expect(first!.classes()).toContain('cursor-pointer')
    await second!.find('[role=rowheader]').trigger('click')
    expect(push).toHaveBeenCalledExactlyOnceWith('/things/b')
    push.mockClear()
    await first!.find('a').trigger('click')
    await first!.find('button').trigger('click')
    expect(push).not.toHaveBeenCalled()
  })

  it('is not clickable without a detail view', async () => {
    const wrapper = mountTable({ to: undefined })
    const row = wrapper.find('tbody tr')
    expect(row.classes()).not.toContain('cursor-pointer')
    await row.find('[role=rowheader]').trigger('click')
    expect(push).not.toHaveBeenCalled()
  })

  it('is not clickable for a row without a location', async () => {
    const wrapper = mountTable({ to: (r: Row) => (r.id === 'a' ? undefined : `/things/${r.id}`) })
    const [first, second] = wrapper.findAll('tbody tr')
    expect(first!.classes()).not.toContain('cursor-pointer')
    expect(second!.classes()).toContain('cursor-pointer')
    await first!.find('[role=rowheader]').trigger('click')
    expect(push).not.toHaveBeenCalled()
  })

  it('hands the row location to the row slot', () => {
    const wrapper = mountTable()
    expect(wrapper.findAll('tbody a')[1]!.attributes('data-to')).toBe('/things/b')
  })

  it('calls the row-click handler instead of navigating', async () => {
    const onRowClick = vi.fn()
    const wrapper = mountTable({ onRowClick })
    const [first] = wrapper.findAll('tbody tr')
    expect(first!.classes()).toContain('cursor-pointer')
    await first!.find('[role=rowheader]').trigger('click')
    expect(onRowClick).toHaveBeenCalledExactlyOnceWith(rows[0])
    expect(push).not.toHaveBeenCalled()
    await first!.find('button').trigger('click')
    expect(onRowClick).toHaveBeenCalledOnce()
  })

  it('applies the row class and attributes, and runs both click handlers', async () => {
    const attrClick = vi.fn()
    const wrapper = mountTable({
      rowClass: (r: Row) => ({ 'text-medium-emphasis': r.id === 'a' }),
      rowAttrs: (r: Row) => ({ 'data-row': r.id, onClick: attrClick }),
    })
    const [first, second] = wrapper.findAll('tbody tr')
    expect(first!.classes()).toContain('text-medium-emphasis')
    expect(first!.classes()).toContain('cursor-pointer')
    expect(second!.classes()).not.toContain('text-medium-emphasis')
    expect(second!.attributes('data-row')).toBe('b')
    await second!.find('[role=rowheader]').trigger('click')
    expect(attrClick).toHaveBeenCalledOnce()
    expect(push).toHaveBeenCalledExactlyOnceWith('/things/b')
  })

  it('marks the open row as current for assistive technology', () => {
    params.value = { id: 'b' }
    const [first, second] = mountTable().findAll('tbody tr')
    expect(second!.attributes('aria-current')).toBe('true')
    expect(first!.attributes('aria-current')).toBeUndefined()
  })

  it('takes the current row from isCurrent when given', () => {
    const [first, second] = mountTable({ isCurrent: (r: Row) => r.id === 'a' }).findAll('tbody tr')
    expect(first!.attributes('aria-current')).toBe('true')
    expect(second!.attributes('aria-current')).toBeUndefined()
  })

  it('shows the empty text only when nothing is loading', async () => {
    const empty = { rows: [], emptyText: 'Nothing here.' }
    expect(mountTable(empty).text()).toContain('Nothing here.')
    expect(mountTable({ ...empty, loading: true }).text()).not.toContain('Nothing here.')
    expect(mountTable({ emptyText: 'Nothing here.' }).text()).not.toContain('Nothing here.')
  })

  it('says that it is loading and marks the table busy', () => {
    const idle = mountTable()
    expect(idle.find('[role="status"]').text()).toBe('')
    expect(idle.find('.v-table').attributes('aria-busy')).toBeUndefined()

    const wrapper = mountTable({ loading: true })
    expect(wrapper.find('[role="status"]').text()).toBe('Loading…')
    expect(wrapper.find('.v-table').attributes('aria-busy')).toBe('true')
  })

  it('has placeholder rows until there are rows, then dims them while loading', () => {
    const first = mountTable({ loading: true, rows: [] })
    expect(first.findAll('tbody .v-skeleton-loader')).toHaveLength(5)

    const again = mountTable({ loading: true })
    expect(again.find('tbody').classes()).toContain('opacity-50')
    expect(again.find('tbody .v-skeleton-loader').exists()).toBe(false)
  })
})
