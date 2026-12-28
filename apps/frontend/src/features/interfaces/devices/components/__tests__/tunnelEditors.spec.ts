import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import { shownErrors } from '@/tests/shownErrors'
import { httpError } from '@/tests/apiErrors'
import GifEditor from '../GifEditor.vue'
import GreEditor from '../GreEditor.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

const tunnel = {
  'local-addr': 'lan',
  'remote-addr': '192.0.2.1',
  'tunnel-local-addr': '10.0.0.1',
  'tunnel-remote-addr': '10.0.0.2',
  'tunnel-remote-net': '32',
  descr: 'Lab',
}
const addresses = {
  single: { label: 'Manual address' },
  interfaces: { label: 'Interfaces', items: { lan: 'LAN' } },
}
let addressesFail: boolean

beforeEach(() => {
  document.body.innerHTML = ''
  setActivePinia(createPinia())
  addressesFail = true
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'ok' })
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => {
      if (!String(path).endsWith('get_if_options')) return { gif: tunnel, gre: tunnel }
      if (addressesFail) throw httpError(500)
      return addresses
    })
})

describe.each([
  ['gif', GifEditor],
  ['gre', GreEditor],
])('the %s drawer', (kind, editor) => {
  async function open() {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
    })
    await router.push('/edit/t1')
    const wrapper = mount(editor, {
      props: { id: 't1' },
      attachTo: document.body,
      global: { plugins: [router] },
    })
    await flushPromises()
    return wrapper
  }
  const field = (key: string) => document.getElementById(`tunnel-${kind}-${key}`)

  it('says why in place of the local address when the addresses did not load', async () => {
    const wrapper = await open()
    expect(shownErrors()).toEqual([
      expect.stringContaining('Could not load the addresses for the local end.'),
    ])
    expect(field('local-addr')).toBeNull()
    expect(field('remote-addr')).not.toBeNull()

    // Asked for again when the drawer opens.
    wrapper.unmount()
    addressesFail = false
    await open()
    expect(shownErrors()).toEqual([])
    expect(field('local-addr')).not.toBeNull()
  })
})
