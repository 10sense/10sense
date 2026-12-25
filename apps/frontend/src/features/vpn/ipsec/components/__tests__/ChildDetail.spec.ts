import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import { expectListedFields, isOpen, panelOf, toggle } from '@/tests/advancedPanels'
import { useChildrenStore } from '../../stores/children'
import ChildDetail from '../ChildDetail.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

beforeEach(async () => {
  document.body.innerHTML = ''
  setActivePinia(createPinia())
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'saved' })
  // A new one has the defaults; the stored one is rekeyed at another interval.
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => ({
      child: {
        description: 'Lab',
        close_action: { none: { value: 'None', selected: 1 } },
        rekey_time: path.includes('{uuid}') ? '600' : '3600',
      },
    }))
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/edit/r1')
  mount(ChildDetail, {
    props: { connection: 'c1', id: 'r1' },
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
})

it('has its advanced fields in a panel, closed at first', () => {
  const panels = [...document.querySelectorAll('.v-expansion-panel')]
  expect(panels.map(isOpen)).toEqual([false])
  expect(
    document.getElementById('ipsec-child-description')!.closest('.v-expansion-panel')
  ).toBeNull()
  const panel = panelOf(document.getElementById('ipsec-child-rekey_time')!)
  expect(toggle(panel).textContent).toContain('1 customized')
})

it('opens the panel for each of its fields that has to be corrected', async () => {
  await expectListedFields(useChildrenStore().editor, 'ipsec-child', 4)
})
