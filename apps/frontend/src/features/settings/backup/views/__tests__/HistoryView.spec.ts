import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import backupsFixture from '@/tests/fixtures/settings/core-backup-backups-this.json'
import { getJson } from '@/lib/api'
import HistoryView from '../HistoryView.vue'
import { recordToasts } from '@/tests/toasts'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))

enableAutoUnmount(afterEach)

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/settings/backup/history')
  const wrapper = mount(HistoryView, {
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  return wrapper
}

/** The notices of a failure on the page, as the user reads them (an action's is empty until it fails). */
const alerts = (wrapper: VueWrapper) =>
  wrapper.findAll('[role="alert"]').filter((alert) => alert.text() !== '')
const retry = (wrapper: VueWrapper) =>
  alerts(wrapper)[0]!
    .findAll('button')
    .find((b) => b.text() === 'Retry')!

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset().mockResolvedValue(backupsFixture)
})

describe('HistoryView', () => {
  it('lists the backups by date, user and change, each linking to its drawer by file name', async () => {
    const wrapper = await mountView()
    expect(wrapper.get('caption').text()).toBe('Configuration backups')
    expect(wrapper.findAll('th[scope=col]').map((th) => th.text())).toEqual([
      'Date',
      'User',
      'Change',
    ])
    const rows = wrapper.findAll('tbody tr')
    expect(rows).toHaveLength(backupsFixture.items.length)
    const first = backupsFixture.items[0]!
    expect(rows[0]!.findAll('th, td').map((c) => c.text())).toEqual([
      expect.stringMatching(/Dec 10, 2026/),
      first.username,
      first.description,
    ])
    expect(rows[0]!.get('a').attributes('href')).toBe(`/settings/backup/history/edit/${first.id}`)
  })

  it('says so when there are no backups', async () => {
    vi.mocked(getJson).mockResolvedValue({ items: [] })
    const wrapper = await mountView()
    expect(wrapper.get('.v-empty-state').text()).toBe('No backups are available.')
    expect(wrapper.find('table').exists()).toBe(false)
  })

  it('shows placeholder rows until the firewall answers', async () => {
    vi.mocked(getJson).mockReturnValue(new Promise(() => {}))
    const wrapper = await mountView()
    expect(wrapper.find('tbody[aria-hidden=true]').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('No backups are available.')
  })

  it('says that the list could not be read, not that there are none, and reads again on Retry', async () => {
    const { errors } = recordToasts()
    vi.mocked(getJson).mockRejectedValue(new Error('down'))
    const wrapper = await mountView()
    expect(wrapper.text()).not.toContain('No backups are available.')
    expect(alerts(wrapper).map((alert) => alert.text())).toEqual([
      expect.stringContaining('Could not load the backups.'),
    ])
    expect(errors()).toEqual([])

    vi.mocked(getJson).mockResolvedValue(backupsFixture)
    await retry(wrapper).trigger('click')
    await flushPromises()
    expect(wrapper.findAll('tbody tr')).toHaveLength(backupsFixture.items.length)
    expect(alerts(wrapper)).toEqual([])
  })
})
