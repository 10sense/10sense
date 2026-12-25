import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import { expectListedFields, isOpen, panelOf, toggle } from '@/tests/advancedPanels'
import { useBridgeStore } from '../../stores/bridge'
import BridgeEditor from '../BridgeEditor.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const bridge = {
  members: { lan: { value: 'LAN', selected: 1 } },
  descr: 'Lab',
  proto: { rstp: { value: 'RSTP', selected: 1 }, stp: { value: 'STP', selected: 0 } },
  maxage: '20',
  fwdelay: '15',
  maxaddr: '2000',
}

beforeEach(async () => {
  document.body.innerHTML = ''
  setActivePinia(createPinia())
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'saved' })
  // A new one has the defaults; the stored one has another cache size.
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => ({
      bridge: { ...bridge, ...(!path.includes('{uuid}') && { maxaddr: '' }) },
    }))
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/edit/b1')
  mount(BridgeEditor, {
    props: { id: 'b1' },
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
})

it('has the spanning tree and the other advanced fields in panels, closed at first', () => {
  const panels = [...document.querySelectorAll('.v-expansion-panel')]
  expect(panels.map(isOpen)).toEqual([false, false])
  expect(document.getElementById('device-bridge-members')!.closest('.v-expansion-panel')).toBeNull()
  const [stp, other] = ['maxage', 'maxaddr'].map(
    (key) => toggle(panelOf(document.getElementById(`device-bridge-${key}`)!)).textContent
  )
  expect(stp).not.toContain('customized')
  expect(other).toContain('1 customized')
})

it('opens a panel for each of its fields that has to be corrected', async () => {
  await expectListedFields(useBridgeStore().editor, 'device-bridge', 15)
})
