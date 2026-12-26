import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { postSearch } from '@/lib/api'
import searchFixture from '@/tests/fixtures/settings/auth-group-search.json'
import GroupsView from '../GroupsView.vue'
import { recordToasts, restoreConnection } from '@/tests/toasts'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

beforeEach(() => {
  vi.mocked(postSearch).mockReset().mockResolvedValue(searchFixture)
})

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/settings/users/groups')
  const wrapper = mount(GroupsView, {
    global: { plugins: [createPinia(), router] },
  })
  await flushPromises()
  return { wrapper, router }
}

describe('GroupsView', () => {
  it('lists the groups, each with a link to its drawer', async () => {
    const { wrapper } = await mountView()
    expect(wrapper.get('caption').text()).toBe('Groups')
    expect(wrapper.findAll('thead th').map((th) => [th.text(), th.attributes('scope')])).toEqual([
      ['Name', 'col'],
      ['Members', 'col'],
      ['Description', 'col'],
    ])
    const cells = wrapper.findAll('tbody tr').map((tr) => tr.findAll('th, td').map((c) => c.text()))
    expect(cells).toEqual([['admins', '1', 'System Administrators']])
    const rowHeader = wrapper.get('tbody th')
    expect(rowHeader.attributes('scope')).toBe('row')
    expect(rowHeader.get('a').attributes('href')).toBe(
      `/settings/users/groups/edit/${searchFixture.rows[0]!.uuid}`
    )
  })

  it('opens the drawer on a click on a row', async () => {
    const { wrapper, router } = await mountView()
    await wrapper.get('tbody td').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe(
      `/settings/users/groups/edit/${searchFixture.rows[0]!.uuid}`
    )
  })

  it('offers to add a group, and has no Save and no pending changes', async () => {
    const { wrapper } = await mountView()
    const add = wrapper.findAll('a').find((a) => a.text() === 'Add group')
    expect(add?.attributes('href')).toBe('/settings/users/groups/create')
    expect(wrapper.findAll('button').map((b) => b.text())).not.toContain('Save')
    expect(wrapper.text()).not.toContain('Apply')
  })

  it('reports a failed load, not an empty list, and loads again when the firewall answers', async () => {
    const { errors } = recordToasts()
    vi.mocked(postSearch).mockRejectedValueOnce(new Error('down'))
    const { wrapper } = await mountView()
    expect(errors()).toEqual([])
    expect(wrapper.get('[role=alert]').text()).toContain('Could not load the groups.')
    expect(wrapper.text()).not.toContain('There are no groups.')

    restoreConnection()
    await flushPromises()
    expect(wrapper.find('[role=alert]').exists()).toBe(false)
    expect(wrapper.text()).toContain('admins')
  })

  it('loads the groups again on Retry', async () => {
    vi.mocked(postSearch).mockRejectedValueOnce(new Error('down'))
    const { wrapper } = await mountView()
    await wrapper
      .findAll('[role=alert] button')
      .find((b) => b.text() === 'Retry')!
      .trigger('click')
    await flushPromises()
    expect(wrapper.find('[role=alert]').exists()).toBe(false)
    expect(wrapper.text()).toContain('admins')
  })
})
