import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson } from '@/lib/api'
import ServersView from '../ServersView.vue'
import ServersActions from '../../components/ServersActions.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))
enableAutoUnmount(afterEach)

const path = '/settings/authentication/servers'
const rows = [
  {
    id: 'a1',
    name: 'Directory',
    type: 'ldap',
    description: 'LDAP',
    host: 'ldap.example.com',
    editable: true,
  },
  {
    id: 'local',
    name: 'Local Database',
    type: 'local',
    description: 'Local Database',
    host: 'fw',
    editable: true,
  },
]

/** The tab with its buttons, which its page's frame shows next to the tabs. */
const Tab = defineComponent({ render: () => [h(ServersActions), h(ServersView)] })

beforeEach(() => {
  vi.mocked(getJson).mockReset().mockResolvedValue({ rows })
})

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(path)
  const wrapper = mount(Tab, { global: { plugins: [createPinia(), router] } })
  await flushPromises()
  return { wrapper, router }
}

describe('ServersView', () => {
  it('lists the servers, the local database among them', async () => {
    const { wrapper } = await mountView()
    expect(getJson).toHaveBeenCalledWith('/tensense/auth_servers/search')
    expect(wrapper.get('caption').text()).toBe('Authentication servers')
    expect(wrapper.findAll('thead th').map((th) => th.text())).toEqual([
      'Server name',
      'Type',
      'Host',
    ])
    expect(
      wrapper.findAll('tbody tr').map((tr) => tr.findAll('th, td').map((cell) => cell.text()))
    ).toEqual([
      ['Directory', 'LDAP', 'ldap.example.com'],
      ['Local Database', 'Local Database', 'fw'],
    ])
  })

  it('opens a server by its id, the local database too', async () => {
    const { wrapper } = await mountView()
    const links = wrapper.findAll('tbody a')
    expect(links.map((a) => a.attributes('href'))).toEqual([
      `${path}/edit/a1`,
      `${path}/edit/local`,
    ])
  })

  it('only lists the local database of an older plugin', async () => {
    vi.mocked(getJson).mockResolvedValue({ rows: [{ ...rows[1], id: '', editable: false }] })
    const { wrapper } = await mountView()
    expect(wrapper.text()).toContain('Local Database')
    expect(wrapper.find('tbody a').exists()).toBe(false)
  })

  it('says so when there are no servers, in place of the table', async () => {
    vi.mocked(getJson).mockResolvedValue({ rows: [] })
    const { wrapper } = await mountView()
    expect(wrapper.get('.v-empty-state').text()).toBe('There are no authentication servers.')
    expect(wrapper.find('table').exists()).toBe(false)
  })

  it('does not say that there is no API', async () => {
    const { wrapper } = await mountView()
    expect(wrapper.find('[role=note].v-alert').exists()).toBe(false)
  })

  it('opens the create drawer from "Add server"', async () => {
    const { wrapper, router } = await mountView()
    const add = wrapper.findAll('a').find((a) => a.text() === 'Add server')!
    expect(add.attributes('href')).toBe(`${path}/create`)
    await add.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe(`${path}/create`)
  })
})
