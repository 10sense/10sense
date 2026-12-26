import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, nextTick, reactive, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { text, type Message } from '@shared/i18n/message'
import {
  listPendingKey,
  tabLoadErrorKey,
  tabLoadFailedKey,
} from '@/features/app/components/apiNotice'
import ListTable from '../ListTable.vue'
import TableContainer from '../TableContainer.vue'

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

function mountTable(props: Record<string, unknown> = {}, provide = {}) {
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
            h('th', { scope: 'row' }, [h('a', { href: '#', 'data-to': String(to) }, row.name)]),
            h('td', [h('button', { type: 'button' }, 'go')]),
          ],
        }
      ),
  })
  return mount(Host, { global: { provide } })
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
    expect(body[1]!.find('th[scope="row"]').text()).toBe('Beta')
  })

  it('opens the row on a click on the row, not on a control in it', async () => {
    const wrapper = mountTable()
    const [first, second] = wrapper.findAll('tbody tr')
    expect(first!.classes()).toContain('cursor-pointer')
    await second!.find('th').trigger('click')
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
    await row.find('th').trigger('click')
    expect(push).not.toHaveBeenCalled()
  })

  it('is not clickable for a row without a location', async () => {
    const wrapper = mountTable({ to: (r: Row) => (r.id === 'a' ? undefined : `/things/${r.id}`) })
    const [first, second] = wrapper.findAll('tbody tr')
    expect(first!.classes()).not.toContain('cursor-pointer')
    expect(second!.classes()).toContain('cursor-pointer')
    await first!.find('th').trigger('click')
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
    await first!.find('th').trigger('click')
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
    await second!.find('th').trigger('click')
    expect(attrClick).toHaveBeenCalledOnce()
    expect(push).toHaveBeenCalledExactlyOnceWith('/things/b')
  })

  it('marks the open row as current', () => {
    params.value = { id: 'b' }
    const [first, second] = mountTable().findAll('tbody tr')
    expect(second!.attributes('aria-current')).toBe('true')
    expect(second!.classes()).toContain('row-current')
    expect(first!.attributes('aria-current')).toBeUndefined()
    expect(first!.classes()).not.toContain('row-current')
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

  it('shows neither a table nor the empty text for a load that failed, nor the rows from before', () => {
    const failed = mountTable({ rows: [], emptyText: 'Nothing here.', failed: true })
    expect(failed.find('table').exists()).toBe(false)
    expect(failed.text()).not.toContain('Nothing here.')
    expect(mountTable({ failed: true }).find('table').exists()).toBe(false)
    // Nor while the next attempt runs: the error stays until the answer.
    expect(mountTable({ failed: true, loading: true }).find('table').exists()).toBe(false)
  })

  it('says in its place why its tab or frame did not load, with Retry', async () => {
    const claimed = reactive(new Set<symbol>())
    const retry = vi.fn()
    const error = ref<Message[] | null>([text('Could not load the things.')])
    const provide = {
      [tabLoadErrorKey as symbol]: {
        error: computed(() => error.value),
        retry: computed(() => retry),
        claimed,
      },
      [tabLoadFailedKey as symbol]: computed(() => error.value !== null),
    }
    const wrapper = mountTable({}, provide)
    expect(wrapper.find('table').exists()).toBe(false)
    expect(wrapper.get('.v-alert[role=alert]').text()).toContain('Could not load the things.')
    expect(claimed.size).toBe(1)
    await wrapper.get('.v-alert button').trigger('click')
    expect(retry).toHaveBeenCalledOnce()

    error.value = null
    await nextTick()
    expect(wrapper.findAll('tbody tr')).toHaveLength(rows.length)
    expect(wrapper.find('.v-alert').exists()).toBe(false)
    expect(claimed.size).toBe(0)
  })

  it('leaves the error to its tab when its own rows loaded', () => {
    const claimed = reactive(new Set<symbol>())
    const provide = {
      [tabLoadErrorKey as symbol]: {
        error: computed(() => [text('Could not load something else.')]),
        retry: computed(() => undefined),
        claimed,
      },
      [tabLoadFailedKey as symbol]: computed(() => true),
    }
    const wrapper = mountTable({ failed: false }, provide)
    expect(wrapper.findAll('tbody tr')).toHaveLength(rows.length)
    expect(claimed.size).toBe(0)
  })

  it('says that it is loading and marks the table busy', () => {
    const idle = mountTable()
    expect(idle.find('[role="status"]').text()).toBe('')
    expect(idle.find('.v-table').attributes('aria-busy')).toBeUndefined()

    const wrapper = mountTable({ loading: true })
    expect(wrapper.find('[role="status"]').text()).toBe('Loading…')
    expect(wrapper.find('.v-table').attributes('aria-busy')).toBe('true')
  })

  it('has placeholder rows while its frame waits for the first answer, whatever it is told', () => {
    const provide = { [listPendingKey as symbol]: computed(() => true) }
    const wrapper = mountTable({ rows: [], emptyText: 'Nothing here.' }, provide)
    expect(wrapper.findAll('tbody .v-skeleton-loader')).toHaveLength(5)
    expect(wrapper.text()).not.toContain('Nothing here.')
    expect(wrapper.find('[role="status"]').text()).toBe('Loading…')
  })

  it('shows a progress line only while rows it has load again', () => {
    const line = (props: Record<string, unknown>) =>
      mountTable(props).findComponent({ name: 'VProgressLinear' }).props('active')
    expect(line({ loading: true })).toBe(true)
    expect(line({})).toBe(false)
    expect(line({ loading: true, rows: [] })).toBe(false)
  })

  it('has placeholder rows until there are rows, then dims them while loading', () => {
    const first = mountTable({ loading: true, rows: [] })
    expect(first.findAll('tbody .v-skeleton-loader')).toHaveLength(5)

    const again = mountTable({ loading: true })
    expect(again.find('tbody').classes()).toContain('reloading')
    expect(again.find('tbody .v-skeleton-loader').exists()).toBe(false)
  })

  it('keeps the focus inside when Retry brings the rows back', async () => {
    const error = ref<Message[] | null>([text('Could not load the things.')])
    const wrapper = mount(
      defineComponent({
        setup: () => () =>
          h(
            TableContainer,
            { empty: false, error: error.value, retry: () => (error.value = null) },
            {
              empty: () => 'None',
              default: () =>
                h(
                  ListTable<Row>,
                  { caption: 'Things', rows, rowKey: (r: Row) => r.id },
                  {
                    header: () => h('th', 'Name'),
                    row: ({ row }: { row: Row }) => h('td', row.name),
                  }
                ),
            }
          ),
      }),
      { attachTo: document.body }
    )
    await nextTick()
    expect(wrapper.findAll('[role=alert]')).toHaveLength(1)
    const button = wrapper.get('[role=alert] button')
    ;(button.element as HTMLElement).focus()
    await button.trigger('click')
    await nextTick()
    expect(wrapper.find('[role=alert]').exists()).toBe(false)
    expect(wrapper.findAll('tbody tr')).toHaveLength(rows.length)
    expect(document.activeElement).not.toBe(document.body)
    expect(wrapper.element.contains(document.activeElement)).toBe(true)
    wrapper.unmount()
  })
})
