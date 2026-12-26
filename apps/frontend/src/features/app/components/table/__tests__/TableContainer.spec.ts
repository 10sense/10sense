import { afterEach, describe, expect, it, vi } from 'vitest'
import { text, type Message } from '@shared/i18n/message'
import { h } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import ListTable from '../ListTable.vue'
import TableContainer from '../TableContainer.vue'

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: vi.fn() }),
  useRoute: () => ({ params: {} }),
}))

enableAutoUnmount(afterEach)

interface Thing {
  id: string
}

function mountContainer(props: {
  empty: boolean | null
  error?: Message[] | null
  rows?: Thing[]
  loading?: boolean
}) {
  const { rows = [], loading = false, ...frame } = props
  return mount(TableContainer, {
    props: frame,
    slots: {
      default: () =>
        h(
          ListTable<Thing>,
          { caption: 'Things', rows, rowKey: ({ id }: Thing) => id, loading },
          { header: () => h('th', 'Name'), row: ({ row }: { row: Thing }) => h('td', row.id) }
        ),
      toolbar: () => h('input', { id: 'search' }),
      empty: () => 'There are no things yet.',
      add: () => h('a', { id: 'add', href: '#' }, 'Add thing'),
    },
    attachTo: document.body,
  })
}

const shown = (wrapper: ReturnType<typeof mountContainer>) => ({
  table: wrapper.find('thead').exists() && wrapper.get('thead').isVisible(),
  rows: wrapper.findAll('tbody tr td').filter((cell) => cell.text() !== '' && cell.isVisible())
    .length,
  toolbar: wrapper.find('#search').exists(),
  add: wrapper.findAll('#add').length,
  sentence: wrapper.text().includes('There are no things yet.'),
  placeholder: wrapper.find('.v-skeleton-loader').exists(),
  error: wrapper.find('.v-alert[role=alert]').exists(),
})
const list = {
  table: true,
  rows: 0,
  toolbar: true,
  add: 1,
  sentence: false,
  placeholder: false,
  error: false,
}
const noTable = { ...list, table: false, toolbar: false }

describe('TableContainer', () => {
  it('shows the controls, the table and the Add button while there are entries', () => {
    const wrapper = mountContainer({ empty: false, rows: [{ id: 'a' }] })
    expect(shown(wrapper)).toEqual({ ...list, rows: 1 })
  })

  it('shows the empty sentence and the Add button instead of the table without entries', () => {
    expect(shown(mountContainer({ empty: true }))).toEqual({ ...noTable, sentence: true })
  })

  it('shows its frame with placeholder rows during the first load', () => {
    const wrapper = mountContainer({ empty: null, loading: true })
    expect(shown(wrapper)).toEqual({ ...list, placeholder: true })
  })

  it('shows its frame without rows, placeholders or sentence after a first load that failed', () => {
    const wrapper = mountContainer({ empty: null })
    expect(shown(wrapper)).toEqual(list)
    // Refresh and Add are in reach.
    expect(wrapper.find('[inert]').exists()).toBe(false)
  })

  it('says why the list did not load in place of the table, whatever it held; the controls stay', async () => {
    for (const empty of [null, true, false]) {
      const wrapper = mountContainer({ empty, rows: [{ id: 'a' }] })
      await wrapper.setProps({ error: [text('Could not load the things.')] })
      expect(shown(wrapper)).toEqual({ ...list, table: false, error: true })
      expect(wrapper.get('.v-alert').text()).toBe('Could not load the things.')
      await wrapper.setProps({ error: null, empty: false })
      expect(shown(wrapper)).toEqual({ ...list, rows: 1 })
      wrapper.unmount()
    }
  })

  it('keeps the focus when the control that has it goes with the table', async () => {
    const wrapper = mountContainer({ empty: null, loading: true })
    ;(wrapper.get('#search').element as HTMLElement).focus()
    await wrapper.setProps({ empty: true })
    await flushPromises()
    expect(document.activeElement).toBe(wrapper.element)
  })
})
