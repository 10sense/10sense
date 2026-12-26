import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import searchFixture from '@/tests/fixtures/settings/core-snapshots-search.json'
import { getJson, postJson, postSearch } from '@/lib/api'
import { useSnapshotsStore } from '../../stores/snapshots'
import SnapshotsView from '../SnapshotsView.vue'
import SnapshotsActions from '../../components/SnapshotsActions.vue'
import { recordToasts, restoreConnection } from '@/tests/toasts'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))

enableAutoUnmount(afterEach)

const active = searchFixture.rows[0]!
const other = { ...active, uuid: 'u2', name: 'before-upgrade', active: '-', size: '310M' }
const notice = 'Snapshots need a ZFS file system. This firewall does not use one.'

/** The tab with its buttons, which its page's frame shows next to the tabs. */
const Tab = defineComponent({ render: () => [h(SnapshotsActions), h(SnapshotsView)] })

async function mountView(path = '/settings/backup/snapshots') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/settings/backup/snapshots/edit/:id', component: { template: '<div />' } },
      { path: '/:p(.*)*', component: { template: '<div />' } },
    ],
  })
  await router.push(path)
  const wrapper = mount(Tab, {
    attachTo: document.body,
    global: { plugins: [router] },
  })
  return wrapper
}
type Wrapper = Awaited<ReturnType<typeof mountView>>
const addLink = (wrapper: Wrapper) => wrapper.find('a[href="/settings/backup/snapshots/create"]')

/** The notices of a failure on the page, as the user reads them (an action's is empty until it fails). */
const alerts = (wrapper: VueWrapper) =>
  wrapper.findAll('[role="alert"]').filter((alert) => alert.text() !== '')
const retry = (wrapper: VueWrapper) =>
  alerts(wrapper)[0]!
    .findAll('button')
    .find((b) => b.text() === 'Retry')!

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset().mockResolvedValue({ supported: true })
  vi.mocked(postSearch)
    .mockReset()
    .mockResolvedValue({ rows: [active, other] })
  vi.mocked(postJson).mockReset()
})

describe('SnapshotsView', () => {
  it('lists the snapshots, each a link to its drawer', async () => {
    const wrapper = await mountView()
    await flushPromises()
    expect(wrapper.get('caption').text()).toBe('Snapshots')
    expect(wrapper.findAll('th[scope=col]').map((th) => th.text())).toEqual([
      'Name',
      'Active',
      'Size',
      'Created',
    ])
    const rows = wrapper.findAll('tbody tr').map((tr) => tr.findAll('th, td').map((c) => c.text()))
    expect(rows.map((cells) => cells.slice(0, 3))).toEqual([
      ['default', 'Now, on reboot', '1.27G'],
      ['before-upgrade', 'Not active', '310M'],
    ])
    expect(rows[0]![3]).toMatch(/Mar 25, 2026.*\d:50/)
    expect(wrapper.get('tbody th[scope=row] a').attributes('href')).toBe(
      `/settings/backup/snapshots/edit/${active.uuid}`
    )
    expect(addLink(wrapper).text()).toBe('Add snapshot')
    expect(wrapper.text()).not.toContain(notice)
  })

  it('says so when there are no snapshots, in place of the table', async () => {
    vi.mocked(postSearch).mockResolvedValue({ rows: [] })
    const wrapper = await mountView()
    await flushPromises()
    expect(wrapper.get('.v-empty-state').text()).toBe('There are no snapshots.')
    expect(wrapper.find('table').exists()).toBe(false)
  })

  it('says why there are none when the firewall does not use ZFS', async () => {
    vi.mocked(getJson).mockResolvedValue({ supported: false })
    const wrapper = await mountView()
    await flushPromises()
    expect(wrapper.text()).toContain(notice)
    expect(wrapper.find('table').exists()).toBe(false)
    expect(addLink(wrapper).exists()).toBe(false)
    expect(postSearch).not.toHaveBeenCalled()
  })

  it('offers no new snapshot until it knows', async () => {
    vi.mocked(getJson).mockReturnValue(new Promise(() => {}))
    const wrapper = await mountView()
    await flushPromises()
    expect(addLink(wrapper).exists()).toBe(false)
    expect(wrapper.text()).not.toContain(notice)
  })

  it('reports a failed load, and loads again when the firewall answers', async () => {
    const { errors } = recordToasts()
    vi.mocked(getJson).mockRejectedValueOnce(new Error('offline'))
    const wrapper = await mountView()
    await flushPromises()
    expect(alerts(wrapper).map((alert) => alert.text())).toEqual([
      expect.stringContaining('Could not load the snapshots.'),
    ])
    expect(errors()).toEqual([])
    expect(wrapper.text()).not.toContain('There are no snapshots.')
    expect(addLink(wrapper).exists()).toBe(false)

    restoreConnection()
    await flushPromises()
    expect(wrapper.findAll('tbody tr')).toHaveLength(2)
    expect(alerts(wrapper)).toEqual([])
  })

  it('loads again on Retry after a failed load', async () => {
    vi.mocked(getJson).mockRejectedValueOnce(new Error('offline'))
    const wrapper = await mountView()
    await flushPromises()
    expect(wrapper.find('table').exists()).toBe(false)

    await retry(wrapper).trigger('click')
    await flushPromises()
    expect(wrapper.findAll('tbody tr')).toHaveLength(2)
    expect(alerts(wrapper)).toEqual([])
  })

  // Upstream derives the uuid from the second of creation, and acts on the first
  // snapshot that has it.
  it('shows two snapshots with the same uuid, which open the same drawer', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    onTestFinished(() => warn.mockRestore())
    const twins = ['one', 'two'].map((name) => ({ ...other, name }))
    vi.mocked(postSearch).mockResolvedValue({ rows: [active, ...twins] })
    const wrapper = await mountView(`/settings/backup/snapshots/edit/${other.uuid}`)
    await flushPromises()
    vi.mocked(postSearch).mockResolvedValue({ rows: [twins[1], twins[0], active] })
    await useSnapshotsStore().list.load()
    await flushPromises()

    const links = wrapper.findAll('tbody th a')
    expect(links.map((a) => a.text())).toEqual(['two', 'one', 'default'])
    expect(new Set(links.slice(0, 2).map((a) => a.attributes('href'))).size).toBe(1)
    expect(wrapper.findAll('tr[aria-current=true]')).toHaveLength(2)
    // Vue's "Duplicate keys found during update".
    expect(warn).not.toHaveBeenCalled()
  })

  it('has no Save', async () => {
    const wrapper = await mountView()
    await flushPromises()
    expect(wrapper.findAll('button').filter((b) => b.text() === 'Save')).toEqual([])
  })
})
