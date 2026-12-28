import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson } from '@/lib/api'
import { shownErrors } from '@/tests/shownErrors'
import { httpError } from '@/tests/apiErrors'
import { useInterfacesAssignmentStore } from '../../stores/assignment'
import { useInterfacesOverviewStore } from '../../stores/overview'
import OverviewView from '../OverviewView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(() => new Promise(() => {}))
})

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  const wrapper = mount(OverviewView, { global: { plugins: [router] } })
  await flushPromises()
  return wrapper
}

describe('interfaces OverviewView', () => {
  it('says that the interfaces were refused, and reports devices that failed', async () => {
    const wrapper = await mountView()
    vi.mocked(getJson).mockRejectedValueOnce(httpError(403))
    await useInterfacesOverviewStore().list.load()
    vi.mocked(getJson).mockRejectedValue(httpError(500))
    await useInterfacesAssignmentStore().devices.load()
    await flushPromises()
    expect(shownErrors(wrapper)).toEqual([
      expect.stringContaining('The API key lacks the privilege for this action.'),
      expect.stringContaining('The firewall reported an error (HTTP 500).'),
    ])
  })

  it('has placeholders for the unassigned devices until the interfaces are known', async () => {
    const { devices } = useInterfacesAssignmentStore()
    const wrapper = await mountView()
    vi.mocked(getJson).mockRejectedValue(httpError(500))
    await devices.load()
    await flushPromises()
    expect(wrapper.findAll('table')[1]!.find('.v-skeleton-loader').exists()).toBe(true)
  })

  it('says why it could not check for pending changes, until a refresh', async () => {
    const answers = (pending: () => Promise<unknown>) =>
      vi.mocked(getJson).mockImplementation(async (path) => {
        if (path === '/interfaces/assignment/pending') return pending()
        if (path === '/interfaces/assignment/get_item') return { interface: { if: {} } }
        return { rows: [] }
      })
    answers(() => Promise.reject(httpError(500)))
    const wrapper = await mountView()
    const { list } = useInterfacesOverviewStore()
    list.rows = [
      { id: 'lan', name: 'LAN', device: 'vtnet1', enabled: true, pending: false },
    ] as typeof list.rows
    await flushPromises()
    expect(shownErrors(wrapper)).toContainEqual(
      expect.stringContaining('Could not check for changes waiting to be applied.')
    )

    answers(async () => ({ status: 'pending' }))
    await wrapper.get('button[aria-label="Refresh"]').trigger('click')
    await flushPromises()
    expect(shownErrors(wrapper).join()).not.toContain('Could not check for changes')
    expect(useInterfacesAssignmentStore().apply.pending).toBe(true)
  })
})
