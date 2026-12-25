import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import { expectListedFields, isOpen, panelOf, toggle } from '@/tests/advancedPanels'
import { useCaptivePortalZonesStore } from '../../stores/zones'
import ZoneDetail from '../ZoneDetail.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const record = {
  description: 'Guests',
  zoneid: '0',
  corsPolicy: { listed: { value: 'Specific origins', selected: 1 } },
  corsOrigins: '',
}

beforeEach(async () => {
  document.body.innerHTML = ''
  setActivePinia(createPinia())
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'saved' })
  // The stored one differs from a new one, which has the defaults.
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => ({
      zone: { ...record, ...(path.includes('{uuid}') && { disableRules: '1' }) },
    }))
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/edit/r1')
  mount(ZoneDetail, {
    props: { id: 'r1' },
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
})

const field = (key: string) => document.getElementById(`captive-portal-zone-${key}`)!

it('has its advanced fields in a panel, closed at first', () => {
  const panels = [...document.querySelectorAll('.v-expansion-panel')]
  expect(panels.map(isOpen)).toEqual([false])
  expect(field('description').closest('.v-expansion-panel')).toBeNull()
  expect(toggle(panelOf(field('zoneid'))).textContent).toContain('1 customized')
})

it('opens a panel for each of its fields that has to be corrected', async () => {
  await expectListedFields(useCaptivePortalZonesStore().editor, 'captive-portal-zone', 6)
})
