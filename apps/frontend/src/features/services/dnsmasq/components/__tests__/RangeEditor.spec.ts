import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import { expectListedFields, isOpen, panelOf, toggle } from '@/tests/advancedPanels'
import { useDnsmasqRangesStore } from '../../stores/ranges'
import RangeEditor from '../RangeEditor.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const record = {
  start_addr: '192.168.1.100',
  // Without it, the read finds every object's own `constructor`.
  constructor: {},
  mode: { static: { value: 'static', selected: 0 } },
  domain_type: {
    interface: { value: 'Interface', selected: 0 },
    range: { value: 'Range', selected: 1 },
  },
}

beforeEach(async () => {
  document.body.innerHTML = ''
  setActivePinia(createPinia())
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'saved' })
  // The stored one differs from a new one, which has the defaults.
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => ({
      range: {
        ...record,
        ...(path.includes('{uuid}') && {
          domain_type: {
            interface: { value: 'Interface', selected: 1 },
            range: { value: 'Range', selected: 0 },
          },
        }),
      },
    }))
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/edit/r1')
  mount(RangeEditor, {
    props: { id: 'r1' },
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
})

const field = (key: string) => document.getElementById(`dnsmasq-range-${key}`)!

it('has its advanced fields in a panel, closed at first', () => {
  const panels = [...document.querySelectorAll('.v-expansion-panel')]
  expect(panels.map(isOpen)).toEqual([false])
  expect(field('start_addr').closest('.v-expansion-panel')).toBeNull()
  expect(toggle(panelOf(field('domain_type'))).textContent).toContain('1 customized')
})

it('opens a panel for each of its fields that has to be corrected', async () => {
  await expectListedFields(useDnsmasqRangesStore().editor, 'dnsmasq-range', 2)
})
