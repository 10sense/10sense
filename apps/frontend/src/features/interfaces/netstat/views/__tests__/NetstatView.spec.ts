import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { getJson } from '@/lib/api'
import type { NetstatSection } from '../../netstat'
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
    netisr: { protocol: [{ name: 'ip', policy: 'default' }] },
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

async function mountView(section: NetstatSection = 'interfaces') {
  const wrapper = mount(NetstatView, {
    props: { section },
    attachTo: document.body,
    global: { plugins: [createPinia()] },
  })
  await flushPromises()
  return wrapper
}

async function openTop(wrapper: Awaited<ReturnType<typeof mountView>>) {
  await wrapper.get('.v-treeview-item button').trigger('click')
  await flushPromises()
}

describe('NetstatView', () => {
  it('loads its section, the tree closed, and another tab’s once', async () => {
    const wrapper = await mountView()
    expect(visibleTitles(wrapper)).toEqual(['[LAN] (vtnet0) / 10.0.0.1'])
    // A closed branch's children are not rendered at all, hidden or not.
    expect(wrapper.text()).not.toContain('mtu')
    expect(wrapper.get('[role="tree"]').attributes('aria-label')).toBe('Interfaces')

    await wrapper.setProps({ section: 'netisr' })
    await flushPromises()
    expect(visibleTitles(wrapper)).toEqual(['protocol'])
    await wrapper.setProps({ section: 'interfaces' })
    await flushPromises()
    expect(getJson).toHaveBeenCalledTimes(2)
  })

  it.each(['.v-list-item-title', 'button'])(
    'opens and closes a branch by its %s',
    async (target) => {
      const wrapper = await mountView()
      const branch = wrapper.get('.v-treeview-item')
      await branch.get(target).trigger('click')
      expect(branch.attributes('aria-expanded')).toBe('true')
      await branch.get(target).trigger('click')
      expect(branch.attributes('aria-expanded')).toBe('false')
    }
  )

  it('keeps the same listener open when another one is gone after a refresh', async () => {
    const dhclient = { pid: 81592, 'interface-name': 'vtnet0', process: 'dhclient' }
    const suricata = { pid: 39341, 'interface-name': 'vtnet0', process: 'suricata' }
    const hostwatch = { pid: 52116, 'interface-name': 'vtnet0', process: 'hostwatch' }
    const answer = (...entries: object[]) => ({ 'bpf-statistics': { 'bpf-entry': entries } })
    vi.mocked(getJson)
      .mockResolvedValueOnce(answer(dhclient, suricata, hostwatch))
      .mockResolvedValueOnce(answer(suricata, hostwatch))
    const wrapper = await mountView('bpf')
    await openTop(wrapper)
    await wrapper.findAll('.v-treeview-item')[2]!.trigger('click')
    await flushPromises()
    expect(visibleTitles(wrapper)).toContain('process: suricata')

    await wrapper.get('button[aria-label="Refresh"]').trigger('click')
    // The rows of the place it was in leave with the closing animation.
    await vi.waitFor(() =>
      expect(visibleTitles(wrapper)).toEqual([
        'bpf-entry',
        'vtnet0',
        'pid: 39,341',
        'interface-name: vtnet0',
        'process: suricata',
        'vtnet0',
      ])
    )
  })

  it('keeps open branches open on refresh, and closes them for another tab', async () => {
    const wrapper = await mountView()
    await openTop(wrapper)
    expect(visibleTitles(wrapper)).toEqual(['[LAN] (vtnet0) / 10.0.0.1', 'mtu: 1,500', 'flags'])

    vi.mocked(getJson).mockResolvedValueOnce({
      statistics: { '[LAN] (vtnet0) / 10.0.0.1': { mtu: 1400, flags: { up: true } } },
    })
    await wrapper.get('button[aria-label="Refresh"]').trigger('click')
    await flushPromises()
    expect(visibleTitles(wrapper)).toEqual(['[LAN] (vtnet0) / 10.0.0.1', 'mtu: 1,400', 'flags'])

    await wrapper.setProps({ section: 'netisr' })
    await flushPromises()
    await wrapper.setProps({ section: 'interfaces' })
    await flushPromises()
    expect(visibleTitles(wrapper)).toEqual(['[LAN] (vtnet0) / 10.0.0.1'])
  })
})
