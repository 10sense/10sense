import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postSearch } from '@/lib/api'
import { shownErrors } from '@/tests/shownErrors'
import { httpError } from '@/tests/apiErrors'
import { useDnsmasqTagListStore } from '../../stores/tagList'
import HostsView from '../HostsView.vue'

vi.mock('@/lib/api', () => ({
  getJson: vi.fn(),
  postJson: vi.fn(),
  postSearch: vi.fn(),
  toSearchParams: vi.fn(() => ({})),
}))
enableAutoUnmount(afterEach)

let tagsFail: boolean

beforeEach(() => {
  setActivePinia(createPinia())
  tagsFail = true
  vi.mocked(postSearch)
    .mockReset()
    .mockResolvedValue({ rows: [{ uuid: 'h1', host: 'printer', descr: '' }] })
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => {
      if (path !== '/dnsmasq/settings/get_tag_list') return {}
      if (tagsFail) throw httpError(500)
      return { tags: { items: [{ value: 't1', label: 'guests' }] }, interfaces: { items: [] } }
    })
})

async function open() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  const wrapper = mount(HostsView, { attachTo: document.body, global: { plugins: [router] } })
  await flushPromises()
  return wrapper
}

it('says why in place of the tag filter when the tags did not load, until a refresh', async () => {
  const wrapper = await open()
  const failed = expect.stringContaining('Could not load the tags and interfaces.')
  expect(shownErrors(wrapper)).toEqual([failed])
  const filter = () => wrapper.get('#dnsmasq-hosts-tags')
  expect(filter().isVisible()).toBe(false)

  tagsFail = false
  await wrapper.get('button[aria-label="Refresh"]').trigger('click')
  await flushPromises()
  expect(shownErrors(wrapper)).toEqual([])
  expect(filter().isVisible()).toBe(true)
})

it('asks for the tags again on the next visit when a later load of them failed', async () => {
  tagsFail = false
  const wrapper = await open()
  tagsFail = true
  await useDnsmasqTagListStore().list.load()
  await flushPromises()
  expect(shownErrors(wrapper)).toHaveLength(1)
  wrapper.unmount()

  tagsFail = false
  expect(shownErrors(await open())).toEqual([])
})
