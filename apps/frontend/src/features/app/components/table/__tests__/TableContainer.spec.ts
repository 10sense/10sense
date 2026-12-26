import { describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, inject, nextTick, provide, reactive } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { text, type Message } from '@shared/i18n/message'
import {
  listPendingKey,
  tabLoadErrorKey,
  tabLoadFailedKey,
} from '@/features/app/components/apiNotice'
import { useTabLoadError } from '@/features/app/composables/useTabLoadError'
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

/** The container in a tab with this load error, and who shows the error in the tab. */
function mountInTab(empty: boolean | null, tabError: Message[] | null, own?: Message[] | null) {
  const claimed = reactive(new Set<symbol>())
  const retry = vi.fn()
  const wrapper = mount(
    defineComponent({
      setup: () => {
        provide(tabLoadErrorKey, {
          error: computed(() => tabError),
          retry: computed(() => retry),
          claimed,
        })
        provide(
          tabLoadFailedKey,
          computed(() => tabError !== null)
        )
        return () => h(TableContainer, { empty, error: own }, slots)
      },
    })
  )
  return { wrapper, claimed, retry }
}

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
        const pending = inject(listPendingKey)
        return () => h('p', { id: 'table' }, pending?.value ? 'placeholder rows' : 'rows')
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

  it('keeps its frame when the list did not load, and says why where nothing inside does', async () => {
    const retry = vi.fn()
    const wrapper = mountContainer(false, failed, retry)
    // A plain table knows nothing of the load: the frame says so.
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

  it('leaves the error of its tab to its table, or else to the tab', () => {
    const { wrapper, claimed } = mountInTab(false, failed)
    expect(shown(wrapper)).toEqual(list)
    expect(claimed.size).toBe(0)
    expect(shown(mountInTab(null, failed).wrapper)).toEqual({
      ...nothing,
      table: true,
      toolbar: true,
      add: true,
    })
  })

  it('gives its table its own error, not the tab’s', async () => {
    const Table = defineComponent({
      setup() {
        const { error } = useTabLoadError(() => true)
        return () => h('p', { id: 'table' }, error?.value?.length ? 'failed' : 'rows')
      },
    })
    const inTab = (own: Message[] | null) => {
      const claimed = reactive(new Set<symbol>())
      const wrapper = mount(
        defineComponent({
          setup: () => {
            provide(tabLoadErrorKey, {
              error: computed(() => failed),
              retry: computed(() => undefined),
              claimed,
            })
            return () =>
              h(TableContainer, { empty: false, error: own }, { default: () => h(Table) })
          },
        })
      )
      return { wrapper, claimed }
    }
    // Its own list loaded, whatever else in the tab did not: the tab keeps its notice.
    const loaded = inTab(null)
    expect(loaded.wrapper.get('#table').text()).toBe('rows')
    expect(loaded.claimed.size).toBe(0)
    // The table says the frame's error: the frame does not say it again.
    const own = inTab([text('Could not load this list.')])
    expect(own.wrapper.get('#table').text()).toBe('failed')
    await nextTick()
    expect(own.wrapper.find('.v-alert').exists()).toBe(false)
    expect(own.claimed.size).toBe(0)
  })
})
