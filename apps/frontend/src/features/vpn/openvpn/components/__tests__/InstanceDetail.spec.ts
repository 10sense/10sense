import { afterEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import { expectListedFields, isOpen, panelOf, toggle } from '@/tests/advancedPanels'
import { useInstancesStore } from '../../stores/instances'
import InstanceDetail from '../InstanceDetail.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const roles = (role: string) =>
  Object.fromEntries(
    ['server', 'client'].map((key) => [key, { value: key, selected: key === role ? 1 : 0 }])
  )

async function open(role: string) {
  document.body.innerHTML = ''
  setActivePinia(createPinia())
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'saved' })
  // A new one has the defaults; the stored one has another MTU.
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => ({
      instance: {
        role: roles(role),
        verb: { 3: { value: '3 (Normal)', selected: 1 } },
        topology: { subnet: { value: 'subnet', selected: 1 } },
        tun_mtu: path.includes('{uuid}') ? '1400' : '',
      },
    }))
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/edit/r1')
  mount(InstanceDetail, {
    props: { id: 'r1' },
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
}

const field = (key: string) => document.getElementById(`openvpn-instance-${key}`)
const panels = () => [...document.querySelectorAll('.v-expansion-panel')]

it('has the advanced fields of each card in a panel, closed at first', async () => {
  await open('server')
  expect(panels().map(isOpen)).toEqual([false, false, false, false])
  expect(
    ['verb', 'ca', 'provision_exclusive', 'tun_mtu'].map((key) =>
      panels().indexOf(panelOf(field(key)!))
    )
  ).toEqual([0, 1, 2, 3])
  expect(field('description')!.closest('.v-expansion-panel')).toBeNull()
  expect(panels().map((panel) => toggle(panel).textContent!.includes('1 customized'))).toEqual([
    false,
    false,
    false,
    true,
  ])
})

it('leaves out the fields of a server, and a panel of only those, for a client', async () => {
  await open('client')
  expect(panels()).toHaveLength(3)
  for (const key of ['maxclients', 'auth-gen-token-secret', 'push_inactive']) {
    expect(field(key), key).toBeNull()
  }
  for (const key of ['verb', 'ca', 'tun_mtu']) expect(field(key), key).not.toBeNull()
})

it.each([
  ['server', 21],
  ['client', 11],
])('opens a panel for each field of a %s that has to be corrected', async (role, count) => {
  await open(role)
  await expectListedFields(useInstancesStore().editor, 'openvpn-instance', count)
})
