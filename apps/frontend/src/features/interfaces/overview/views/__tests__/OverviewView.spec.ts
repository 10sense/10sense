import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson } from '@/lib/api'
import { httpError } from '@/tests/apiErrors'
import { recordToasts } from '@/tests/toasts'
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
    const { errors } = recordToasts()
    const wrapper = await mountView()
    vi.mocked(getJson).mockRejectedValueOnce(httpError(403))
    await useInterfacesOverviewStore().list.load()
    vi.mocked(getJson).mockRejectedValue(httpError(500))
    await useInterfacesAssignmentStore().devices.load()
    await flushPromises()
    expect(wrapper.findAll('.v-alert[role=alert]').map((alert) => alert.text())).toEqual([
      'The API key lacks the privilege for this action.',
    ])
    expect(errors()).toHaveLength(1)
  })

  it('has placeholders for the unassigned devices until the interfaces are known', async () => {
    const { devices } = useInterfacesAssignmentStore()
    const wrapper = await mountView()
    vi.mocked(getJson).mockRejectedValue(httpError(500))
    await devices.load()
    await flushPromises()
    expect(wrapper.findAll('table')[1]!.find('.v-skeleton-loader').exists()).toBe(true)
  })
})
