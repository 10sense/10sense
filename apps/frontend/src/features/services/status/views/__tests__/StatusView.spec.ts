import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { postJson, postSearch } from '@/lib/api'
import { recordToasts } from '@/tests/toasts'
import { useServicesStatusStore } from '../../stores/services'
import StatusView from '../StatusView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const service = (name: string, description: string) => ({
  id: name,
  name,
  description,
  running: 1,
  locked: 0,
})

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(postJson).mockReset()
  vi.mocked(postSearch).mockResolvedValue({
    rows: [service('cron', 'Cron'), service('ntpd', 'Network Time Daemon')],
  })
})

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { render: () => null } }],
  })
  const wrapper = mount(StatusView, { global: { plugins: [router] } })
  await flushPromises()
  const restart = (name: string) =>
    wrapper.find(`[role=group][aria-label*="${name}"] button[aria-label="Restart the service"]`)
  /** What the popover at the service's Restart says, if it is open. */
  const errorAt = (name: string) =>
    document.getElementById(restart(name).attributes('aria-describedby') ?? '')?.textContent
  const search = async (text: string) => {
    await wrapper.get('input[type=search]').setValue(text)
    await flushPromises()
  }
  return { wrapper, restart, errorAt, search }
}

describe('Services StatusView', () => {
  it('says why a command failed at its button: no notice on the page, no toast', async () => {
    const { toasts } = recordToasts()
    const { wrapper, restart, errorAt } = await mountView()
    vi.mocked(postJson).mockRejectedValueOnce(new Error('down'))
    await restart('Cron').trigger('click')
    await flushPromises()
    expect(errorAt('Cron')).toContain('Could not restart Cron.')
    expect(errorAt('Network Time Daemon')).toBeUndefined()
    // The popover is in Vuetify's overlay container, outside the page.
    expect(wrapper.find('[role=alert]').exists()).toBe(false)
    expect(toasts).toEqual([])

    await useServicesStatusStore().list.load()
    await flushPromises()
    expect(errorAt('Cron')).toContain('Could not restart Cron.')
  })

  it('shows nothing any more once the row was gone', async () => {
    const { restart, errorAt, search } = await mountView()
    vi.mocked(postJson).mockRejectedValueOnce(new Error('down'))
    await restart('Cron').trigger('click')
    await flushPromises()
    await search('ntpd')
    expect(restart('Cron').exists()).toBe(false)
    await search('')
    expect(restart('Cron').exists()).toBe(true)
    expect(errorAt('Cron')).toBeUndefined()
  })

  it('notifies a command that fails while its row is gone', async () => {
    const { errors } = recordToasts()
    const { restart, errorAt, search } = await mountView()
    let fail = () => {}
    vi.mocked(postJson).mockImplementationOnce(
      () => new Promise((_, reject) => (fail = () => reject(new Error('down'))))
    )
    await restart('Cron').trigger('click')
    await search('ntpd')
    fail()
    await flushPromises()
    expect(errors()).toEqual([expect.stringContaining('Could not restart Cron.')])

    await search('')
    expect(errorAt('Cron')).toBeUndefined()
    // Not even for a moment, on its way out.
    expect(document.body.textContent).not.toContain('Could not restart Cron.')
  })
})
