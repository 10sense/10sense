import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import { expectListedFields, isOpen, panelOf, toggle } from '@/tests/advancedPanels'
import { useKeaSubnets4Store } from '../../stores/subnets'
import SubnetDetail from '../SubnetDetail.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const record = {
  subnet: '192.168.1.0/24',
  interface: {},
  match_code: {},
  match_encoding: {},
  match_data: '',
  ddns_dns_port: '53',
  option_data: {},
}

beforeEach(async () => {
  document.body.innerHTML = ''
  setActivePinia(createPinia())
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'saved' })
  // The stored one differs from a new one, which has the defaults.
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) =>
      path.includes('subnet')
        ? {
            subnet4: {
              ...record,
              ...(path.includes('{uuid}') && { ddns_dns_port: '5353', subnet_id: '7' }),
            },
          }
        : { dhcpv4: { general: {}, lexpire: {}, ha: {} } }
    )
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/edit/r1')
  mount(SubnetDetail, {
    props: { id: 'r1' },
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
})

const field = (key: string) => document.getElementById(`kea4-subnet-${key}`)!

it('has its advanced fields in panels, closed at first', () => {
  const panels = [...document.querySelectorAll('.v-expansion-panel')]
  expect(panels.map(isOpen)).toEqual([false, false, false, false])
  expect(field('subnet').closest('.v-expansion-panel')).toBeNull()
  expect(toggle(panelOf(field('match_data'))).textContent).not.toContain('customized')
  // A new subnet's id is the next free one: the stored subnet's own is not a change.
  expect(toggle(panelOf(field('subnet_id'))).textContent).not.toContain('customized')
  expect(toggle(panelOf(field('option_data.v4_dnr'))).textContent).not.toContain('customized')
  expect(toggle(panelOf(field('ddns_dns_port'))).textContent).toContain('1 customized')
})

it('opens a panel for each of its fields that has to be corrected', async () => {
  await expectListedFields(useKeaSubnets4Store().editor, 'kea4-subnet', 14)
})
