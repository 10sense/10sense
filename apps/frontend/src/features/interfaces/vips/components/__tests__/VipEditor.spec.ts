import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount } from '@vue/test-utils'
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { expectListedFields, isOpen, panelOf, toggle } from '@/tests/advancedPanels'
import { all, fields, openDrawer, text } from '../../../ppp/components/__tests__/drawer'
import { useVipStore } from '../../stores/vip'
import VipEditor from '../VipEditor.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const choice = (value: string) => ({ [value]: { value, selected: 1 } })
const stored = { mode: choice('carp'), network: '10.0.0.2/24', gateway: '', advskew: '100' }

let pinia: Pinia
const { input } = fields('vip')

/** Opens the stored one with `values`; a new one has the defaults. */
async function open(values: object = {}) {
  vi.mocked(getJson).mockImplementation(async (path) => ({
    vip: path.includes('{') ? { ...stored, ...values } : { mode: choice('ipalias'), advskew: '0' },
  }))
  await openDrawer(VipEditor, pinia, '/list', 'x1')
}

beforeEach(() => {
  document.body.innerHTML = ''
  pinia = createPinia()
  setActivePinia(pinia)
  vi.mocked(getJson).mockReset()
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'ok' })
})

it('has the gateway and the skew in a panel, closed at first', async () => {
  await open()
  const panels = all('.v-expansion-panel')
  expect(panels.map(isOpen)).toEqual([false])
  expect(text(toggle(panels[0]!))).toBe('Advanced1 customized')
  expect(input('advbase')!.closest('.v-expansion-panel')).toBeNull()
})

it('has no skew for an address that is not CARP', async () => {
  await open({ mode: choice('ipalias') })
  expect(isOpen(panelOf(input('gateway')!))).toBe(false)
  expect(input('advskew')).toBeNull()
  // The skew it stores does not apply, so it does not count.
  expect(text(toggle(panelOf(input('gateway')!)))).toBe('Advanced')
})

it('opens the panel for each of its fields that has to be corrected', async () => {
  await open()
  await expectListedFields(useVipStore().editor, 'vip', 2)
})
