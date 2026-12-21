import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { getJson } from '@/lib/api'
import NetstatView from '../NetstatView.vue'

vi.mock('@/lib/api', async (actual) => ({
  ...(await actual<typeof import('@/lib/api')>()),
  getJson: vi.fn(),
}))
enableAutoUnmount(afterEach)

const answers: Record<string, unknown> = {
  '/diagnostics/interface/get_interface_statistics': {
    statistics: { '[LAN] (vtnet0) / 10.0.0.1': { mtu: 1500, flags: { up: true } } },
  },
  '/diagnostics/interface/get_netisr_statistics': {
    statistics: { netisr: { 'max-threads': 1 } },
  },
}

beforeEach(() => {
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => answers[path])
})

const visibleTitles = (wrapper: ReturnType<typeof mount>) =>
  wrapper
    .findAll('.v-treeview-item .v-list-item-title')
    .filter((title) => title.isVisible())
    .map((title) => title.text())

describe('NetstatView', () => {
  it('loads its section, the top of the tree open, and another tab’s once', async () => {
    const wrapper = mount(NetstatView, {
      props: { section: 'interfaces' },
      attachTo: document.body,
      global: { plugins: [createPinia()] },
    })
    await flushPromises()
    expect(visibleTitles(wrapper)).toEqual(['[LAN] (vtnet0) / 10.0.0.1', 'mtu: 1,500', 'flags'])
    // A closed branch's children are not rendered at all, hidden or not.
    expect(wrapper.text()).not.toContain('up: true')
    expect(wrapper.get('[role="tree"]').attributes('aria-label')).toBe('Interfaces')

    await wrapper.setProps({ section: 'netisr' })
    await flushPromises()
    expect(visibleTitles(wrapper)).toEqual(['netisr', 'max-threads: 1'])
    await wrapper.setProps({ section: 'interfaces' })
    await flushPromises()
    expect(getJson).toHaveBeenCalledTimes(2)
  })
})
