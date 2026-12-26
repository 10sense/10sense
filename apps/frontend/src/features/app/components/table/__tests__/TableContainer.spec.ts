import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { text, type Message } from '@shared/i18n/message'
import { useLoadContext } from '@/features/app/composables/loadContext'
import TabPage from '@/features/app/components/TabPage.vue'
import TableContainer from '../TableContainer.vue'

const slots = {
  default: () => h('table', { id: 'table' }),
  toolbar: () => h('input', { id: 'search' }),
  empty: () => 'There are no things yet.',
  add: () => h('a', { id: 'add' }, 'Add thing'),
}
const failed = [text('Could not load the things.')]

const mountContainer = (empty: boolean | null, error?: Message[] | null, retry?: () => unknown) =>
  mount(TableContainer, { props: { empty, error, retry }, slots })

/** The container in a tab with this load error. */
const mountInTab = (empty: boolean | null, tabError: Message[] | null, own?: Message[] | null) =>
  mount(TabPage, {
    props: { error: tabError },
    slots: { default: () => h(TableContainer, { empty, error: own }, slots) },
  })

const isShown = (wrapper: VueWrapper, selector: string) =>
  wrapper.find(selector).exists() && wrapper.get(selector).isVisible()
const shown = (wrapper: VueWrapper) => ({
  // Mounted but hidden before the first answer.
  table: isShown(wrapper, '#table'),
  toolbar: isShown(wrapper, '#search'),
  add: wrapper.find('#add').exists(),
  sentence: wrapper.text().includes('There are no things yet.'),
  placeholder: wrapper.find('.v-skeleton-loader').exists(),
  error: wrapper.find('.v-alert[role=alert]').exists(),
})
const nothing = {
  table: false,
  toolbar: false,
  add: false,
  sentence: false,
  placeholder: false,
  error: false,
}
const list = { ...nothing, table: true, toolbar: true, add: true }

describe('TableContainer', () => {
  it('shows the controls, the table and the Add button while there are entries', () => {
    expect(shown(mountContainer(false))).toEqual(list)
  })

  it('shows the empty sentence and the Add button instead of the table without entries', () => {
    expect(shown(mountContainer(true))).toEqual({ ...nothing, sentence: true, add: true })
  })

  it('shows its frame, out of reach, until the firewall has answered, and tells its table', async () => {
    const Table = defineComponent({
      setup() {
        const { pending } = useLoadContext()
        return () => h('p', { id: 'table' }, pending.value ? 'placeholder rows' : 'rows')
      },
    })
    const wrapper = mount(TableContainer, {
      props: { empty: null },
      slots: { ...slots, default: () => h(Table) },
    })
    expect(shown(wrapper)).toEqual(list)
    expect(wrapper.get('#table').text()).toBe('placeholder rows')
    // The Add button and the frame; not the list's own actions.
    expect(wrapper.findAll('[inert]')).toHaveLength(2)
    expect(wrapper.get('#add').element.closest('[inert]')).not.toBeNull()

    await wrapper.setProps({ empty: false })
    expect(wrapper.get('#table').text()).toBe('rows')
    expect(wrapper.find('[inert]').exists()).toBe(false)
  })

  it('keeps its frame when the list did not load, and says why', async () => {
    const retry = vi.fn()
    const wrapper = mountContainer(false, failed, retry)
    // A plain table knows nothing of the load, so it stays.
    expect(shown(wrapper)).toEqual({ ...list, error: true })
    expect(wrapper.get('.v-alert').text()).toContain('Could not load the things.')
    await wrapper.get('.v-alert button').trigger('click')
    expect(retry).toHaveBeenCalledOnce()
  })

  it('shows the frame, with the Add button, in place of the placeholder and of the empty sentence too', () => {
    const first = { ...nothing, table: true, toolbar: true, add: true, error: true }
    expect(shown(mountContainer(null, failed))).toEqual(first)
    expect(shown(mountContainer(true, failed))).toEqual(first)
  })

  it('says the error of its tab, which then does not', async () => {
    for (const empty of [false, null, true]) {
      const wrapper = mountInTab(empty, failed)
      await nextTick()
      expect(shown(wrapper)).toEqual({ ...list, error: true })
      expect(wrapper.findAll('.v-alert')).toHaveLength(1)
      expect(wrapper.getComponent(TableContainer).find('.v-alert').exists()).toBe(true)
    }
  })

  it('goes by its own error, not the tab’s', async () => {
    // Its own list loaded, whatever else in the tab did not: the tab keeps its notice.
    const loaded = mountInTab(false, failed, null)
    await nextTick()
    expect(shown(loaded)).toEqual({ ...list, error: true })
    expect(loaded.getComponent(TableContainer).find('.v-alert').exists()).toBe(false)
    const own = mountInTab(false, null, [text('Could not load this list.')])
    await nextTick()
    expect(own.getComponent(TableContainer).get('.v-alert').text()).toContain(
      'Could not load this list.'
    )
  })
})
