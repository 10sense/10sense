import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import { expectListedFields, isOpen, panelOf, toggle } from '@/tests/advancedPanels'
import { useGatewaysStore } from '../../stores/gateways'
import GatewayEditor from '../GatewayEditor.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

beforeEach(async () => {
  document.body.innerHTML = ''
  setActivePinia(createPinia())
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'saved' })
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => ({
      gateway_item: { name: 'WAN_GW', weight: path.includes('{uuid}') ? '5' : '1' },
    }))
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/edit/g1')
  mount(GatewayEditor, {
    props: { id: 'g1' },
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
})

it('has its advanced fields in a card that opens by its title', () => {
  const panel = panelOf(document.getElementById('gateway-weight')!)
  expect(isOpen(panel)).toBe(false)
  expect(toggle(panel).textContent).toContain('1 customized')
})

it('opens the card for each of its fields that has to be corrected', async () => {
  await expectListedFields(useGatewaysStore().editor, 'gateway', 9)
})
