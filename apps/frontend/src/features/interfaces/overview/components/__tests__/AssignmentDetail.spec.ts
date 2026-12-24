import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { getJson } from '@/lib/api'
import { fields, openDrawer } from '../../../ppp/components/__tests__/drawer'
import AssignmentDetail from '../AssignmentDetail.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

beforeEach(() => void (document.body.innerHTML = ''))

it('offers no device without a name, as the firewall lists for an empty <ppp/>', async () => {
  const pinia = createPinia()
  setActivePinia(pinia)
  vi.mocked(getJson).mockResolvedValue({
    interface: {
      descr: 'LAN',
      if: {
        vtnet1: { value: 'vtnet1 (00:00:5e:00:53:01)', selected: 1 },
        '': { value: '() - ', selected: 0 },
        ppp1: { value: 'ppp1 (/dev/cuau0) - modem', selected: 0 },
      },
    },
  })
  await openDrawer(AssignmentDetail, pinia, '/interfaces/interfaces', 'lan')
  expect(await fields('interface-assignment').choices('if')).toEqual([
    'vtnet1 (00:00:5e:00:53:01)',
    'ppp1 (/dev/cuau0) - modem',
  ])
})
