import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { postSearch } from '@/lib/api'
import GroupsView from '../GroupsView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const uuid = '6f9f0c4e-1d2b-4a57-9b0e-7c1d2e3f4a5b'

beforeEach(() => {
  vi.mocked(postSearch)
    .mockReset()
    .mockResolvedValue({
      rows: [
        {
          uuid,
          ifname: 'lans',
          members: 'LAN, OPT1',
          sequence: '5',
          nogroup: '0',
          descr: 'Inside',
        },
        {
          uuid: 'openvpn',
          ifname: 'openvpn',
          members: '',
          sequence: '10',
          nogroup: '',
          descr: 'OpenVPN (Group)',
        },
      ],
    })
})

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/firewall/groups')
  const wrapper = mount(GroupsView, { global: { plugins: [createPinia(), router] } })
  await flushPromises()
  return { wrapper, router }
}

describe('GroupsView', () => {
  it("lists the groups as upstream's grid does", async () => {
    const { wrapper } = await mountView()
    expect(wrapper.get('caption').text()).toBe('Interface groups')
    expect(wrapper.findAll('thead th').map((th) => th.text())).toEqual([
      'Name',
      'Members',
      'Sequence',
      'Description',
    ])
    const cells = wrapper.findAll('tbody tr').map((tr) => tr.findAll('th, td').map((c) => c.text()))
    expect(cells).toEqual([
      ['lans', 'LAN, OPT1', '5', 'Inside'],
      ['openvpn', '', '10', 'OpenVPN (Group)'],
    ])
  })

  it('opens a group, but not a built-in one', async () => {
    const { wrapper, router } = await mountView()
    const [own, builtIn] = wrapper.findAll('tbody tr')
    expect(own!.get('[role="rowheader"] a').attributes('href')).toBe(
      `/firewall/groups/edit/${uuid}`
    )
    expect(builtIn!.find('a').exists()).toBe(false)
    await builtIn!.get('td').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/firewall/groups')
  })

  it('offers to add a group', async () => {
    const { wrapper } = await mountView()
    const add = wrapper.findAll('a').find((a) => a.text() === 'Add group')
    expect(add?.attributes('href')).toBe('/firewall/groups/create')
  })
})
