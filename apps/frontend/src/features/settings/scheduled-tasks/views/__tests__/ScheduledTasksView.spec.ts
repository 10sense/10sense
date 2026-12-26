import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { postJson, postSearch } from '@/lib/api'
import searchFixture from '@/tests/fixtures/settings/cron-settings-search_jobs.handmade.json'
import { inShell } from '@/tests/reconfigureShell'
import { useJobsStore } from '../../stores/jobs'
import ScheduledTasksView from '../ScheduledTasksView.vue'
import SettingsFrame from '../../../components/SettingsFrame.vue'
import { recordToasts, restoreConnection } from '@/tests/toasts'

vi.mock('@/lib/api', () => ({
  getJson: vi.fn(),
  postJson: vi.fn(),
  postSearch: vi.fn(),
  RECONFIGURE_TIMEOUT: 120_000,
}))
enableAutoUnmount(afterEach)

const path = '/settings/scheduled-tasks'

beforeEach(() => {
  localStorage.clear()
  vi.mocked(postJson).mockReset().mockResolvedValue({ status: 'ok' })
  vi.mocked(postSearch).mockReset().mockResolvedValue(searchFixture)
})

/** The notices of a failure on the page, as the user reads them (an action's is empty until it fails). */
const alerts = (wrapper: VueWrapper) =>
  wrapper.findAll('[role="alert"]').filter((alert) => alert.text() !== '')
const retry = (wrapper: VueWrapper) =>
  alerts(wrapper)[0]!
    .findAll('button')
    .find((b) => b.text() === 'Retry')!

async function mountView() {
  const pinia = createPinia()
  setActivePinia(pinia)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/:p(.*)*',
        meta: { page: 'settings/scheduled-tasks' },
        component: ScheduledTasksView,
      },
    ],
  })
  await router.push(path)
  // The view in its page's frame, which has the pending-changes button.
  const wrapper = mount(inShell(SettingsFrame, { page: 'scheduled-tasks' }), {
    attachTo: document.body,
    global: { plugins: [pinia, router], stubs: { PendingChangesButton: false } },
  })
  await flushPromises()
  return { wrapper, router, apply: useJobsStore().apply }
}

describe('ScheduledTasksView', () => {
  it('lists the jobs, each with a link to its drawer', async () => {
    const { wrapper } = await mountView()
    expect(wrapper.get('caption').text()).toBe('Jobs')
    expect(wrapper.findAll('thead th').map((th) => [th.text(), th.attributes('scope')])).toEqual([
      ['Command', 'col'],
      ['Minutes', 'col'],
      ['Hours', 'col'],
      ['Description', 'col'],
    ])
    const cells = wrapper.findAll('tbody tr').map((tr) => tr.findAll('th, td').map((c) => c.text()))
    expect(cells).toEqual([
      ['Automatic firmware update', '0', '3', 'Nightly update'],
      ['Update and reload intrusion detection rules', '0', '0', 'ids rule updates'],
      ['acmeclient cron-auto-renew', '*/15', '*', 'Renew certificates'],
    ])
    const rowHeader = wrapper.get('tbody th')
    expect(rowHeader.attributes('scope')).toBe('row')
    expect(rowHeader.get('a').attributes('href')).toBe(
      `${path}/edit/${searchFixture.rows[0]!.uuid}`
    )
  })

  it('opens the drawer on a click on a row', async () => {
    const { wrapper, router } = await mountView()
    await wrapper.get('tbody td').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe(`${path}/edit/${searchFixture.rows[0]!.uuid}`)
  })

  it('offers to add a job, and has no Save', async () => {
    const { wrapper } = await mountView()
    const add = wrapper.findAll('a').find((a) => a.text() === 'Add job')
    expect(add?.attributes('href')).toBe(`${path}/create`)
    expect(wrapper.findAll('button').map((b) => b.text())).not.toContain('Save')
  })

  it('offers to apply pending changes, until they are applied', async () => {
    const { apply } = await mountView()
    const buttonOf = (label: string) =>
      [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim() === label)
    const button = () => buttonOf('Apply changes')
    expect(button()).toBeUndefined()
    apply.mark()
    await flushPromises()

    vi.mocked(postJson).mockResolvedValueOnce({ status: 'failed' })
    button()!.click()
    await flushPromises()
    // Red, with the reason for screen readers; the menu shows it too.
    expect(button()!.classList).toContain('bg-error')
    expect(document.body.querySelector('[role=status]')!.textContent).not.toBe('')

    button()!.click()
    await flushPromises()
    expect(vi.mocked(postJson).mock.calls).toEqual(
      Array(2).fill(['/cron/service/reconfigure', {}, undefined, { timeout: 120_000 }])
    )
    expect(button()).toBeUndefined()
    expect(buttonOf('Applied')!.classList).toContain('bg-success')
  })

  it('says that there are no jobs', async () => {
    vi.mocked(postSearch).mockResolvedValue({ rows: [] })
    const { wrapper } = await mountView()
    expect(wrapper.text()).toContain('There are no jobs.')
  })

  it('reports a failed load, not an empty list, and loads again when the firewall answers', async () => {
    const { errors } = recordToasts()
    vi.mocked(postSearch).mockRejectedValueOnce(new Error('down'))
    const { wrapper } = await mountView()
    expect(alerts(wrapper).map((alert) => alert.text())).toEqual([
      expect.stringContaining('Could not load the jobs.'),
    ])
    expect(errors()).toEqual([])
    expect(wrapper.text()).not.toContain('There are no jobs.')
    expect(wrapper.find('table').exists()).toBe(false)
    // Adding needs no list.
    expect(wrapper.findAll('a').map((a) => a.text())).toContain('Add job')

    restoreConnection()
    await flushPromises()
    expect(wrapper.text()).toContain('Nightly update')
    expect(alerts(wrapper)).toEqual([])
  })

  it('loads again on Retry after a failed load', async () => {
    vi.mocked(postSearch).mockRejectedValueOnce(new Error('down'))
    const { wrapper } = await mountView()
    expect(wrapper.text()).not.toContain('Nightly update')

    await retry(wrapper).trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Nightly update')
    expect(alerts(wrapper)).toEqual([])
  })
})
