import { describe, expect, it } from 'vitest'
import { computed, defineComponent, h, provide } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { tabLoadFailedKey } from '@/features/app/components/apiNotice'
import TableContainer from '../TableContainer.vue'

const slots = {
  default: '<table id="table" />',
  empty: 'There are no things yet.',
  add: '<a id="add">Add thing</a>',
}

const mountContainer = (empty: boolean | null, failed?: boolean) =>
  mount(TableContainer, { props: { empty, failed }, slots })

/** The container in a tab whose load failed, or did not. */
const mountInTab = (empty: boolean | null, tabFailed: boolean) =>
  mount(
    defineComponent({
      setup: () => {
        provide(
          tabLoadFailedKey,
          computed(() => tabFailed)
        )
        return () => h(TableContainer, { empty }, slots)
      },
    })
  )

const shown = (wrapper: VueWrapper) => ({
  // Mounted but hidden before the first answer.
  table:
    wrapper.find('#table').exists() &&
    wrapper.get('#table').element.parentElement!.style.display === '',
  add: wrapper.find('#add').exists(),
  sentence: wrapper.text().includes('There are no things yet.'),
  placeholder: wrapper.find('.v-skeleton-loader').exists(),
})
const nothing = { table: false, add: false, sentence: false, placeholder: false }

describe('TableContainer', () => {
  it('shows the table and the Add button while there are entries', () => {
    expect(shown(mountContainer(false))).toEqual({ ...nothing, table: true, add: true })
  })

  it('shows the empty sentence and the Add button instead of the table without entries', () => {
    expect(shown(mountContainer(true))).toEqual({ ...nothing, sentence: true, add: true })
  })

  it('has a placeholder until the firewall has answered', () => {
    expect(shown(mountContainer(null))).toEqual({ ...nothing, placeholder: true })
  })

  it('shows nothing for a first load that failed, which the notice above reports', () => {
    expect(shown(mountContainer(null, true))).toEqual(nothing)
    expect(shown(mountInTab(null, true))).toEqual(nothing)
    expect(shown(mountInTab(null, false))).toEqual({ ...nothing, placeholder: true })
    // Its own list loaded, whatever else in the tab did not.
    expect(shown(mountContainer(null, false))).toEqual({ ...nothing, placeholder: true })
  })

  it('keeps what the firewall last answered when a reload fails', () => {
    expect(shown(mountContainer(false, true))).toEqual({ ...nothing, table: true, add: true })
    expect(shown(mountContainer(true, true))).toEqual({ ...nothing, sentence: true, add: true })
  })
})
