import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount } from '@vue/test-utils'
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { expectListedFields, isOpen, toggle } from '@/tests/advancedPanels'
import { all, fields, openDrawer, text } from '../../../ppp/components/__tests__/drawer'
import { useVxlanStore } from '../../stores/vxlan'
import VxlanDetail from '../VxlanDetail.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const stored = { deviceId: '1', vxlanid: '7', vxlanlocalport: '4789', vxlanremoteport: '' }

let pinia: Pinia
const { input } = fields('device-vxlan')

/** Opens the stored one with `values`; a new one has the defaults. */
async function open(values: object = {}) {
  vi.mocked(getJson).mockImplementation(async (path) => ({
    vxlan: path.includes('{') ? { ...stored, ...values } : {},
  }))
  await openDrawer(VxlanDetail, pinia, '/list', 'x1')
}

beforeEach(() => {
  document.body.innerHTML = ''
  pinia = createPinia()
  setActivePinia(pinia)
  vi.mocked(getJson).mockReset()
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'ok' })
})

it('has the ports in a panel, closed at first', async () => {
  await open()
  const panels = all('.v-expansion-panel')
  expect(panels.map(isOpen)).toEqual([false])
  expect(text(toggle(panels[0]!))).toBe('Advanced1 customized')
  expect(input('vxlanid')!.closest('.v-expansion-panel')).toBeNull()
})

it('opens the panel for each of its fields that has to be corrected', async () => {
  await open()
  await expectListedFields(useVxlanStore().editor, 'device-vxlan', 2)
})
