import { afterEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { text as message } from '@shared/i18n/message'
import { getJson, postJson, postSearch } from '@/lib/api'
import { shownErrors } from '@/tests/shownErrors'
import { useSchedulesStore } from '../../stores/schedules'
import SchedulesView from '../SchedulesView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/firewall/schedules')
  const wrapper = mount(SchedulesView, {
    attachTo: document.body,
    global: { plugins: [createPinia(), router] },
  })
  await flushPromises()
  return { wrapper, router }
}
type Wrapper = Awaited<ReturnType<typeof mountView>>['wrapper']

const text = (value: string) => value.replace(/\s+/g, ' ').trim()
const rows = (wrapper: Wrapper) =>
  wrapper
    .findAll('tbody tr:not(.d-none)')
    .map((row) =>
      row
        .findAll('th, td')
        .map((cell) => text(cell.text()))
        .filter(Boolean)
    )
    .filter((cells) => cells.length > 0)

describe('SchedulesView', () => {
  it('lists every schedule with its time ranges, and says which are always active', async () => {
    const { wrapper } = await mountView()
    expect(rows(wrapper)).toEqual([
      ['office_hours', 'Active', 'Office hours'],
      ['Mon – Fri', '08:00–18:00', 'Weekdays'],
      ['maintenance', 'Inactive', 'Maintenance windows'],
      ['Sun', '02:00–04:00', 'Backups'],
      ['Wed', '22:00–23:00', 'Updates'],
      ['holidays', 'Inactive', 'Office closed'],
      ['Jan 1, Dec 25 – 26', '00:00–23:59'],
      ['new_site', 'Always active'],
      ['No time ranges: rules with this schedule always apply. Add time range'],
    ])
  })

  it('says why the schedules did not load in place of the table, and keeps Refresh', async () => {
    const { wrapper } = await mountView()
    useSchedulesStore().list.error = [message('Could not load the schedules.')]
    await flushPromises()
    expect(shownErrors(wrapper)).toEqual(['Could not load the schedules.'])
    expect(wrapper.get('table').isVisible()).toBe(false)
    expect(wrapper.get('[aria-label=Refresh]').isVisible()).toBe(true)
  })

  it('says that it shows samples, and asks the firewall for nothing', async () => {
    const { wrapper } = await mountView()
    expect(wrapper.text()).toContain('Sample data. This page will work with OPNsense 27.1.')
    for (const request of [getJson, postJson, postSearch]) expect(request).not.toHaveBeenCalled()
  })

  it("opens a schedule's drawer, a time range's, and that of a first time range", async () => {
    const { wrapper } = await mountView()
    const link = (label: string) =>
      wrapper
        .findAll('tbody a')
        .find((a) => text(a.text()) === label)!
        .attributes('href')
    const id = '6f0c8a52-3d1e-4b7a-9c55-0d2f4a7e1b0'
    expect(link('office_hours')).toBe(`/firewall/schedules/edit/${id}1`)
    expect(link('Mon – Fri')).toBe(
      `/firewall/schedules/${id}1/ranges/edit/a1d3c7f0-52b8-4e64-8f19-7c0b9e2d4a11`
    )
    expect(link('Add time range')).toBe(`/firewall/schedules/${id}4/ranges/create`)
  })

  it('finds a schedule by its time ranges too, and shows it whole', async () => {
    const { wrapper } = await mountView()
    await wrapper.get('input').setValue('backups')
    await vi.waitFor(() =>
      expect(rows(wrapper).map(([name]) => name)).toEqual(['maintenance', 'Sun', 'Wed'])
    )
  })
})
