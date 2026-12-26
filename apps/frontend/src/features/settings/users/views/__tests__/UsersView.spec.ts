import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { postSearch } from '@/lib/api'
import fixture from '@/tests/fixtures/settings/auth-user-search.json'
import UsersView from '../UsersView.vue'
import { recordToasts, restoreConnection } from '@/tests/toasts'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))

enableAutoUnmount(afterEach)

const path = '/settings/users/users'
const api = { uuid: 'u2', name: 'api', descr: 'Automation', group_memberships: '' }

beforeEach(() => {
  vi.mocked(postSearch)
    .mockReset()
    .mockResolvedValue({ rows: [...fixture.rows, api] })
})

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(path)
  const wrapper = mount(UsersView, {
    attachTo: document.body,
    global: { plugins: [createPinia(), router] },
  })
  await flushPromises()
  return { wrapper, router }
}

describe('UsersView', () => {
  it('lists the users', async () => {
    const { wrapper } = await mountView()
    expect(wrapper.get('caption').text()).toBe('Users')
    const headers = wrapper.findAll('thead th')
    expect(headers.map((th) => th.text())).toEqual(['Username', 'Full name', 'Groups'])
    expect(headers.every((th) => th.attributes('scope') === 'col')).toBe(true)
    const rows = wrapper.findAll('tbody tr').map((tr) => tr.findAll('th, td').map((c) => c.text()))
    expect(rows).toEqual([
      ['root', 'System Administrator', 'admins'],
      ['api', 'Automation', '–'],
    ])
    expect(wrapper.get('tbody th').attributes('scope')).toBe('row')
  })

  it('opens a user from its row and its link', async () => {
    const { wrapper, router } = await mountView()
    const row = wrapper.findAll('tbody tr')[1]!
    expect(row.get('a').attributes('href')).toBe(`${path}/edit/u2`)
    await row.findAll('td')[0]!.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe(`${path}/edit/u2`)
  })

  it('has "Add user" and no Save', async () => {
    const { wrapper } = await mountView()
    const add = wrapper.findAll('a').find((a) => a.text() === 'Add user')
    expect(add?.attributes('href')).toBe(`${path}/create`)
    expect(wrapper.findAll('button').some((b) => b.text() === 'Save')).toBe(false)
  })

  it('says that there are none', async () => {
    vi.mocked(postSearch).mockResolvedValue({ rows: [] })
    const { wrapper } = await mountView()
    expect(wrapper.text()).toContain('No users configured.')
  })

  it('reports a failed load, and loads again when the firewall answers', async () => {
    const { errors } = recordToasts()
    vi.mocked(postSearch).mockRejectedValueOnce(new Error('offline'))
    const { wrapper } = await mountView()
    expect(errors()).toEqual([])
    expect(wrapper.get('[role=alert]').text()).toContain('Could not load the users.')
    expect(wrapper.text()).not.toContain('No users configured.')
    restoreConnection()
    await flushPromises()
    expect(wrapper.find('[role=alert]').exists()).toBe(false)
    expect(wrapper.findAll('tbody tr')).toHaveLength(2)
  })

  it('loads the users again on Retry', async () => {
    vi.mocked(postSearch).mockRejectedValueOnce(new Error('offline'))
    const { wrapper } = await mountView()
    await wrapper
      .findAll('[role=alert] button')
      .find((b) => b.text() === 'Retry')!
      .trigger('click')
    await flushPromises()
    expect(wrapper.find('[role=alert]').exists()).toBe(false)
    expect(wrapper.findAll('tbody tr')).toHaveLength(2)
  })
})
