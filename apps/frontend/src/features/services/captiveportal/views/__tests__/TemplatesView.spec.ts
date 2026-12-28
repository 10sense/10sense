import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { postSearch } from '@/lib/api'
import { shownErrors } from '@/tests/shownErrors'
import { httpError } from '@/tests/apiErrors'
import { useCaptivePortalZonesStore } from '../../stores/zones'
import TemplatesView from '../TemplatesView.vue'

vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  postSearch: vi.fn(),
}))
enableAutoUnmount(afterEach)

const zone = {
  uuid: 'z1',
  enabled: '1',
  zoneid: '0',
  roaming: '1',
  description: 'Guests',
  interfaces: 'lan',
  authservers: '',
  template: 't1',
}
const zonesNotLoaded = [expect.stringContaining('Could not load the zones.')]
let zonesFail: boolean

beforeEach(() => {
  setActivePinia(createPinia())
  zonesFail = false
  vi.mocked(postSearch)
    .mockReset()
    .mockImplementation(async (path) => {
      if (path.includes('template')) return { rows: [{ uuid: 't1', name: 'Lobby', fileid: 'f1' }] }
      if (zonesFail) throw httpError(500)
      return { rows: [zone] }
    })
})

async function open() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  const wrapper = mount(TemplatesView, { attachTo: document.body, global: { plugins: [router] } })
  await flushPromises()
  return wrapper
}

it('lists the templates with the zones that use them', async () => {
  const wrapper = await open()
  expect(shownErrors(wrapper)).toEqual([])
  expect(wrapper.get('tbody tr').text()).toContain('Guests')
})

it('says why in place of the templates when the zones did not load, and asks again', async () => {
  zonesFail = true
  const first = await open()
  expect(shownErrors(first)).toEqual(zonesNotLoaded)
  expect(first.get('table').isVisible()).toBe(false)
  first.unmount()

  zonesFail = false
  const second = await open()
  expect(shownErrors(second)).toEqual([])
  expect(second.get('tbody tr').text()).toContain('Guests')
})

it('does so too when the zones had loaded before', async () => {
  const first = await open()
  zonesFail = true
  await useCaptivePortalZonesStore().list.load()
  await flushPromises()
  expect(shownErrors(first)).toEqual(zonesNotLoaded)
  first.unmount()

  zonesFail = false
  expect(shownErrors(await open())).toEqual([])
})
