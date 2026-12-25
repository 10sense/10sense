import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { expectListedFields, isOpen, panelOf, toggle } from '@/tests/advancedPanels'
import { isHeld, saveButton, verified } from '@/tests/saveButton'
import { all, fields, openDrawer, text } from '../../../ppp/components/__tests__/drawer'
import { useInterfacesAssignmentStore } from '../../stores/assignment'
import AssignmentForm from '../AssignmentForm.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const choice = (value: string) => ({ [value]: { value, selected: 1 } })
const stored = {
  if: choice('vtnet1'),
  descr: 'LAN',
  spoofmac: '02:00:00:00:00:01',
  type4: choice('dhcp'),
  type6: choice('dhcp6'),
}

let pinia: Pinia
const { input, type } = fields('interface-assignment')

/** Opens the stored one with `values`; a new one has the defaults. */
async function open(values: object = {}) {
  vi.mocked(getJson).mockImplementation(async (path) => ({
    interface: path.includes('{') ? { ...stored, ...values } : {},
  }))
  await openDrawer(AssignmentForm, pinia, '/list', 'x1')
}

beforeEach(() => {
  document.body.innerHTML = ''
  pinia = createPinia()
  setActivePinia(pinia)
  vi.mocked(getJson).mockReset()
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'ok' })
})

it('has the advanced fields of each group in a panel, closed at first', async () => {
  await open()
  const panels = all('.v-expansion-panel')
  expect(panels.map(isOpen)).toEqual([false, false, false])
  expect(panels.map((panel) => text(toggle(panel)))).toEqual([
    'Advanced1 customized',
    'Advanced',
    'Advanced',
  ])
  expect(
    ['promisc', 'dhcp_send_options', 'dhcp6_send_options'].map((key) =>
      panels.indexOf(panelOf(input(key)!) as HTMLElement)
    )
  ).toEqual([0, 1, 2])
  expect(input('mtu')!.closest('.v-expansion-panel')).toBeNull()
})

it('has no panel for an address type without advanced fields', async () => {
  await open({ type4: choice('staticv4'), type6: choice('staticv6') })
  expect(all('.v-expansion-panel')).toHaveLength(1)
})

it('opens a panel for each of its fields that has to be corrected', async () => {
  await open()
  await expectListedFields(useInterfacesAssignmentStore().editor, 'interface-assignment', 8)
})

it('can be saved as it opens with a device to assign', async () => {
  vi.mocked(getJson).mockResolvedValue({
    interface: { if: { vtnet2: { value: 'vtnet2', selected: 0 } } },
  })
  useInterfacesAssignmentStore().device = 'vtnet2'
  await openDrawer(AssignmentForm, pinia, '/list')
  await verified()
  expect(isHeld()).toBe(false)
  saveButton().click()
  await flushPromises()
  expect(postJson).toHaveBeenCalledWith('/interfaces/assignment/add_item', {
    interface: expect.objectContaining({ if: 'vtnet2' }),
  })
})

it('waits for an edit when it opens without a device', async () => {
  vi.mocked(getJson).mockResolvedValue({
    interface: { if: { vtnet2: { value: 'vtnet2', selected: 0 } } },
  })
  await openDrawer(AssignmentForm, pinia, '/list')
  expect(isHeld()).toBe(true)
  await type('descr', 'DMZ')
  await verified()
  expect(isHeld()).toBe(false)
})
