import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import { expectListedFields, isOpen, panelOf, toggle } from '@/tests/advancedPanels'
import { useRadvdEntriesStore } from '../../stores/entries'
import EntryDetail from '../EntryDetail.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const record = {
  MinRtrAdvInterval: '200',
  AdvDefaultPreference: { medium: { value: 'Medium', selected: 1 } },
  AdvCurHopLimit: '64',
  dns: '1',
  AdvLinkMTU: '',
}

beforeEach(async () => {
  document.body.innerHTML = ''
  setActivePinia(createPinia())
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'saved' })
  // The stored one differs from a new one, which has the defaults.
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => ({
      entries: { ...record, ...(path.includes('{uuid}') && { dns: '0', AdvLinkMTU: '1492' }) },
    }))
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/edit/r1')
  mount(EntryDetail, {
    props: { id: 'r1' },
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
})

const field = (key: string) => document.getElementById(`radvd-entry-${key}`)!

it('has its advanced fields in a panel, closed at first', () => {
  const panels = [...document.querySelectorAll('.v-expansion-panel')]
  expect(panels.map(isOpen)).toEqual([false])
  expect(field('MinRtrAdvInterval').closest('.v-expansion-panel')).toBeNull()
  expect(toggle(panelOf(field('AdvLinkMTU'))).textContent).toContain('2 customized')
})

it('opens a panel for each of its fields that has to be corrected', async () => {
  await expectListedFields(useRadvdEntriesStore().editor, 'radvd-entry', 17)
})
