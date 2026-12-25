import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { instanceStatus, listInstances } from '@/lib/multiadminApi'
import { reloadTo } from '@/lib/reload'
import InstancesListView from '../views/InstancesListView.vue'

vi.mock('@/lib/multiadminApi', () => ({ listInstances: vi.fn(), instanceStatus: vi.fn() }))
vi.mock('@/lib/reload', () => ({ reloadTo: vi.fn() }))

async function list() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/multiadmin')
  const pinia = createPinia()
  setActivePinia(pinia)
  const wrapper = mount(InstancesListView, {
    global: { plugins: [pinia, router] },
  })
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(listInstances).mockResolvedValue([
    { id: 'a', name: 'fw01', url: 'https://10.0.0.1', enabled: true },
    { id: 'b', name: 'fw02', url: 'https://10.0.0.2', enabled: false },
  ])
  vi.mocked(instanceStatus).mockResolvedValue({ status: 'online' })
})

describe('InstancesListView', () => {
  it('shows each instance', async () => {
    const rows = (await list()).findAll('tbody tr')
    expect(rows).toHaveLength(2)
    expect(rows[0]?.text()).toContain('fw01')
    expect(rows[0]?.text()).toContain('https://10.0.0.1')
    expect(rows[0]?.text()).toContain('Yes')
    expect(rows[1]?.text()).toContain('No')
  })

  it('shows the status as a dot before the name, with no column of its own', async () => {
    const wrapper = await list()
    const rows = wrapper.findAll('tbody tr')
    const name = rows[0]!.get('th[scope="row"]')
    expect(name.get('.status-dot').attributes('title')).toBe('Online')
    // Said to screen readers only.
    expect(name.get('.d-sr-only').text()).toContain('Online')
    expect(name.element.firstElementChild?.classList).toContain('status-dot')
    expect(wrapper.findAll('thead th').map((th) => th.text())).not.toContain('Status')
    expect(rows[1]!.find('.status-dot').exists()).toBe(false)
  })

  it('connects when an enabled row is clicked', async () => {
    const wrapper = await list()
    await wrapper.findAll('tbody tr')[0]!.get('td').trigger('click')
    expect(reloadTo).toHaveBeenCalledWith('/dashboard')
    expect(sessionStorage.getItem('10sense.instance')).toBe('a')
  })

  it('connects from the name, for keyboard and screen-reader users', async () => {
    const wrapper = await list()
    const name = wrapper.get('button[aria-label="Connect to fw01"]')
    expect(name.text()).toBe('fw01')
    await name.trigger('click')
    expect(reloadTo).toHaveBeenCalledTimes(1)
  })

  it('has no separate Connect button', async () => {
    const wrapper = await list()
    expect(wrapper.findAll('button').map((b) => b.text())).not.toContain('Connect')
  })

  it('opens a disabled instance for editing instead', async () => {
    const wrapper = await list()
    const row = wrapper.findAll('tbody tr')[1]!
    expect(row.find('button').exists()).toBe(false)
    await row.get('td').trigger('click')
    await flushPromises()
    expect(reloadTo).not.toHaveBeenCalled()
    expect(wrapper.vm.$router.currentRoute.value.path).toBe('/multiadmin/edit/b')
  })

  it('does not connect when Edit is clicked', async () => {
    const wrapper = await list()
    await wrapper.get('a[aria-label="Edit fw01"]').trigger('click')
    await flushPromises()
    expect(reloadTo).not.toHaveBeenCalled()
  })

  it('puts Add instance under the table', async () => {
    const wrapper = await list()
    const table = wrapper.get('table').element
    const add = wrapper.get('a[href="/multiadmin/create"]').element
    expect(table.compareDocumentPosition(add) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('says so when there is no instance, with Add instance and no table', async () => {
    vi.mocked(listInstances).mockResolvedValue([])
    const wrapper = await list()
    expect(wrapper.text()).toContain('No instances yet.')
    expect(wrapper.find('table').exists()).toBe(false)
    expect(wrapper.find('a[href="/multiadmin/create"]').exists()).toBe(true)
  })

  it('says why the list did not load, once, in place of the table', async () => {
    vi.mocked(listInstances).mockRejectedValue(new Error('down'))
    const wrapper = await list()
    expect(wrapper.find('table').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('No instances yet.')
    expect(wrapper.findAll('button').filter((b) => b.text() === 'Retry')).toHaveLength(1)
  })

  it('links to editing and adding', async () => {
    const wrapper = await list()
    expect(wrapper.get('a[aria-label="Edit fw02"]').attributes('href')).toBe('/multiadmin/edit/b')
    expect(wrapper.find('a[href="/multiadmin/create"]').text()).toBe('Add instance')
  })

  it('asks for the status of the instances that a Retry loads', async () => {
    vi.mocked(listInstances).mockRejectedValueOnce(new Error('network'))
    const wrapper = await list()
    expect(instanceStatus).not.toHaveBeenCalled()
    await wrapper.get('[role=alert] button').trigger('click')
    await flushPromises()
    expect(instanceStatus).toHaveBeenCalledWith('a')
    expect(wrapper.get('tbody .status-dot').attributes('title')).toBe('Online')
  })
})
