import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import { expectListedFields, isOpen, panelOf, toggle } from '@/tests/advancedPanels'
import { useInstancesStore } from '../../stores/instances'
import InstanceEditor from '../InstanceEditor.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

beforeEach(async () => {
  document.body.innerHTML = ''
  setActivePinia(createPinia())
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'saved' })
  // A new one has the defaults; the stored one has another MTU.
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => ({
      server: { name: 'Lab', mtu: path.includes('{uuid}') ? '1380' : '' },
    }))
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/edit/r1')
  mount(InstanceEditor, {
    props: { id: 'r1' },
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
})

it('has its advanced fields in a panel, closed at first', () => {
  const panels = [...document.querySelectorAll('.v-expansion-panel')]
  expect(panels.map(isOpen)).toEqual([false])
  expect(
    document.getElementById('wireguard-instance-name')!.closest('.v-expansion-panel')
  ).toBeNull()
  const panel = panelOf(document.getElementById('wireguard-instance-mtu')!)
  expect(toggle(panel).textContent).toContain('1 customized')
})

it('opens the panel for each of its fields that has to be corrected', async () => {
  await expectListedFields(useInstancesStore().editor, 'wireguard-instance', 3)
})
