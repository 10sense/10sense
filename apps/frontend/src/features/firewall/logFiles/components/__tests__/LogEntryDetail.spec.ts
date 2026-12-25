import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson } from '@/lib/api'
import IpAddressLabel from '@/features/app/components/IpAddressLabel.vue'
import { entry } from '../../__tests__/fixtures'
import { useLiveLogStore } from '../../stores/liveLog'
import LogEntryDetail from '../LogEntryDetail.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn() }))
enableAutoUnmount(afterEach)

const RULE = '0b7b1c2e-1111-4222-8333-944455556666'

beforeEach(async () => {
  document.body.innerHTML = ''
  setActivePinia(createPinia())
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) =>
      path === '/diagnostics/interface/get_interface_names'
        ? { vtnet0: 'WAN' }
        : [
            entry('mine', { rid: RULE, label: 'Allow web' }),
            entry('generated'),
            entry('blocked', { action: 'block' }),
          ]
    )
  const store = useLiveLogStore()
  await Promise.all([store.load(), store.interfaces.load()])
})

async function mountDrawer(id: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(`/firewall/log-files/live/edit/${id}?filter=action%3Dpass`)
  const wrapper = mount(LogEntryDetail, {
    props: { id },
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  return wrapper
}

const drawer = () => document.querySelector('.route-drawer')!
const labels = () => [...drawer().querySelectorAll('dt')].map((dt) => dt.textContent?.trim())

describe('LogEntryDetail', () => {
  it('shows every field by name, in order, but upstream’s hidden ones', async () => {
    await mountDrawer('generated')
    expect(drawer().querySelector('section h2')?.textContent).toContain('let out anything')
    expect(labels()).toEqual([...labels()].sort((a, b) => a!.localeCompare(b!)))
    expect(labels()).toContain('__timestamp__')
    expect(labels()).not.toContain('__digest__')
    expect(labels()).not.toContain('__host__')
    expect(drawer().textContent).toContain('WAN (vtnet0)')
    // The firewall's own rule: nothing to open.
    expect(drawer().textContent).not.toContain('Open the rule')
  })

  it.each([
    ['generated', 'address'],
    ['blocked', 'blocked-connection'],
  ])('marks the ends of the %s entry as %s', async (id, name) => {
    const wrapper = await mountDrawer(id)
    const ends = wrapper.findAllComponents(IpAddressLabel).map((label) => label.props())
    expect(ends).toMatchObject([
      { address: '192.0.2.10', context: { name } },
      { address: '10.0.0.3', context: { name } },
    ])
  })

  it('knows the host names that Live View looked up', async () => {
    const { names } = useLiveLogStore().hosts
    names.set('10.0.0.3', 'fw.lan')
    // Its lookup still runs.
    names.set('192.0.2.10', null)
    const wrapper = await mountDrawer('generated')
    const contexts = wrapper
      .findAllComponents(IpAddressLabel)
      .map((label) => label.props('context'))
    expect(contexts).toStrictEqual([{ name: 'address' }, { name: 'address', hostname: 'fw.lan' }])
  })

  it('opens a rule made here in Rules', async () => {
    await mountDrawer('mine')
    const link = [...drawer().querySelectorAll('a')].find(
      (a) => a.textContent?.trim() === 'Open the rule'
    )
    expect(link?.getAttribute('href')).toBe(`/firewall/rules/all-rules/edit/${RULE}`)
  })

  it('says so when the entry is no longer kept', async () => {
    await mountDrawer('gone')
    expect(drawer().textContent).toContain('This entry is no longer among those kept.')
  })
})
