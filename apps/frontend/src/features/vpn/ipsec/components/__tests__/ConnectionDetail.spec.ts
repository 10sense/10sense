import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import { expectListedFields, isOpen, panelOf, toggle } from '@/tests/advancedPanels'
import { useConnectionsStore } from '../../stores/connections'
import ConnectionDetail from '../ConnectionDetail.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

beforeEach(async () => {
  document.body.innerHTML = ''
  setActivePinia(createPinia())
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'saved' })
  // A new one has the defaults; the stored one has another rekey interval, and no parts.
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) =>
      path.includes('/search_')
        ? { rows: [] }
        : {
            connection: {
              description: 'Lab',
              unique: { no: { value: 'No (default)', selected: 1 } },
              rekey_time: path.includes('{uuid}') ? '600' : '',
            },
          }
    )
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/edit/r1')
  mount(ConnectionDetail, {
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
    document.getElementById('ipsec-connection-description')!.closest('.v-expansion-panel')
  ).toBeNull()
  const panel = panelOf(document.getElementById('ipsec-connection-rekey_time')!)
  expect(toggle(panel).textContent).toContain('1 customized')
})

it('opens the panel for each of its fields that has to be corrected', async () => {
  await expectListedFields(useConnectionsStore().editor, 'ipsec-connection', 12)
})
