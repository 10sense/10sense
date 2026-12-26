import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, reactive } from 'vue'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { text, type Message } from '@shared/i18n/message'
import TabPage from '@/features/app/components/TabPage.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import { useLoadContext } from '../loadContext'

enableAutoUnmount(afterEach)

const failed = [text('Could not load the things.')]
const other = [text('Could not load the others.')]

/** What a table is told by its frame. */
const Table = defineComponent({
  setup() {
    const { failed, pending } = useLoadContext()
    return () => h('i', failed.value ? 'failed' : pending.value ? 'pending' : 'rows')
  },
})

/** A tab with a frame for each of `frames`: its own error, or undefined for the tab's. */
function mountTab(tabError: Message[] | null, frames: (Message[] | null | undefined)[]) {
  const state = reactive({ tabError, frames, empty: false as boolean | null })
  const retryTab = vi.fn()
  const retryFrame = vi.fn()
  const wrapper = mount(
    defineComponent({
      setup: () => () =>
        h(TabPage, { error: state.tabError, retry: retryTab }, () =>
          state.frames.map((error, key) =>
            h(
              TableContainer,
              { key, class: 'frame', empty: state.empty, error, retry: retryFrame },
              { default: () => h(Table), empty: () => 'None' }
            )
          )
        ),
    })
  )
  const alertsIn = (root: { findAll: typeof wrapper.findAll }) =>
    root.findAll('[role=alert] p').map((alert) => alert.text())
  return {
    wrapper,
    state,
    retryTab,
    retryFrame,
    /** Every error said, in the tab and its frames. */
    alerts: () => alertsIn(wrapper),
    /** The errors said by each frame. */
    inFrames: () => wrapper.findAll('.frame').map((frame) => alertsIn(frame as never)),
    tables: () => wrapper.findAll('i').map((table) => table.text()),
  }
}

describe('the load of a tab with list frames', () => {
  it('is said by the tab while no frame is there to say it', async () => {
    const tab = mountTab(failed, [])
    await nextTick()
    expect(tab.alerts()).toEqual(['Could not load the things.'])
  })

  it('is said once, by the first frame without an error of its own, and hides every such table', async () => {
    const tab = mountTab(failed, [undefined, undefined])
    await nextTick()
    expect(tab.alerts()).toHaveLength(1)
    expect(tab.inFrames()).toEqual([['Could not load the things.'], []])
    expect(tab.tables()).toEqual(['failed', 'failed'])
    await tab.wrapper.get('[role=alert] button').trigger('click')
    expect(tab.retryTab).toHaveBeenCalledOnce()
    expect(tab.retryFrame).not.toHaveBeenCalled()
  })

  it('goes back to the tab when the frame goes', async () => {
    const tab = mountTab(failed, [undefined])
    await nextTick()
    tab.state.frames = []
    await nextTick()
    expect(tab.alerts()).toEqual(['Could not load the things.'])
  })

  it('stays with the tab when the frame has loaded its own list', async () => {
    const tab = mountTab(failed, [null])
    await nextTick()
    expect(tab.alerts()).toEqual(['Could not load the things.'])
    expect(tab.inFrames()).toEqual([[]])
    expect(tab.tables()).toEqual(['rows'])
  })

  it('is said next to a frame’s own, different error', async () => {
    const tab = mountTab(failed, [other])
    await nextTick()
    expect(tab.alerts()).toEqual(['Could not load the things.', 'Could not load the others.'])
    expect(tab.inFrames()).toEqual([['Could not load the others.']])
  })

  it('is said only by the frame whose own error is the very same', async () => {
    const tab = mountTab(failed, [undefined, failed])
    await nextTick()
    expect(tab.alerts()).toHaveLength(1)
    expect(tab.inFrames()).toEqual([[], ['Could not load the things.']])
    await tab.wrapper.get('[role=alert] button').trigger('click')
    expect(tab.retryFrame).toHaveBeenCalledOnce()
  })

  it('follows a frame between the tab’s error and its own', async () => {
    const tab = mountTab(failed, [undefined])
    await nextTick()
    expect(tab.inFrames()).toEqual([['Could not load the things.']])
    tab.state.frames = [null]
    await nextTick()
    expect(tab.alerts()).toEqual(['Could not load the things.'])
    expect(tab.inFrames()).toEqual([[]])
    expect(tab.tables()).toEqual(['rows'])
  })

  it('has placeholder rows before the first answer, but not after a failed load', async () => {
    const tab = mountTab(null, [undefined])
    tab.state.empty = null
    await nextTick()
    expect(tab.tables()).toEqual(['pending'])
    tab.state.tabError = failed
    await nextTick()
    expect(tab.tables()).toEqual(['failed'])
  })
})

it('has neither failed nor waits without a tab or a frame', () => {
  expect(mount(Table).text()).toBe('rows')
})
