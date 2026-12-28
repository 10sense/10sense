import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postSearch } from '@/lib/api'
import { httpError } from '@/tests/apiErrors'
import OverridesView from '../OverridesView.vue'

vi.mock('@/lib/api', () => ({
  getJson: vi.fn(),
  postJson: vi.fn(),
  postSearch: vi.fn(),
  toSearchParams: vi.fn(() => ({})),
}))
enableAutoUnmount(afterEach)

const versionPath = '/diagnostics/system/system_information'
const runs = (version: string) => async () => ({
  name: 'fw.example.org',
  versions: [`OPNsense ${version}-amd64`],
})
let systemInformation: () => Promise<unknown>

const override = {
  uuid: '7f0c1f9e-0000-4000-8000-000000000001',
  enabled: '1',
  hostname: 'nas',
  domain: 'example.org',
  rr: 'A',
  server: '192.0.2.10',
  mx: '',
  mxprio: '',
  txtdata: '',
  ttl: '',
  description: '',
}

beforeEach(() => {
  setActivePinia(createPinia())
  systemInformation = runs('26.7.8')
  vi.mocked(postSearch)
    .mockReset()
    .mockResolvedValue({ rows: [override] })
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) =>
      path === versionPath ? systemInformation() : { unbound: { general: { enabled: '1' } } }
    )
})

async function open() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  const wrapper = mount(OverridesView, { attachTo: document.body, global: { plugins: [router] } })
  await flushPromises()
  return wrapper
}

const names = ['Import CSV', 'Export as CSV']
const buttons = (wrapper: VueWrapper) =>
  names.map((name) => wrapper.get<HTMLButtonElement>(`button[aria-label="${name}"]`).element)
const disabled = (wrapper: VueWrapper) => buttons(wrapper).map((button) => button.disabled)
/** Why each button is disabled: the name of the focusable wrapper (`DisabledHint`). */
const hints = (wrapper: VueWrapper) =>
  buttons(wrapper).map((button) => button.closest('[tabindex="0"]')?.getAttribute('aria-label'))
const both = <T>(value: T) => [value, value]

it('offers CSV import and export from 26.7.8 on', async () => {
  const wrapper = await open()
  expect(disabled(wrapper)).toEqual(both(false))
  expect(hints(wrapper)).toEqual(both(undefined))
})

it('disables them on an older firewall, and says why', async () => {
  systemInformation = runs('26.7.7_1')
  const wrapper = await open()
  expect(disabled(wrapper)).toEqual(both(true))
  expect(hints(wrapper)).toEqual(
    both('CSV import and export need OPNsense 26.7.8 or later. This firewall runs 26.7.7.')
  )
})

it.each([
  ['an error', async () => Promise.reject(httpError(500)), 'The firewall reported an error'],
  [
    "the firewall's own message",
    async () => Promise.reject(httpError(500, { errorMessage: 'Unexpected error' })),
    'The firewall reported an error (HTTP 500).',
  ],
  ['a missing privilege', async () => Promise.reject(httpError(403)), 'lacks the privilege'],
  [
    'an answer without the version',
    async () => ({ name: 'fw.example.org', versions: ['FreeBSD 15.1'] }),
    'unexpected answer',
  ],
])('disables them when the version is unknown after %s, until Refresh reads it', async (...row) => {
  const [, answer, cause] = row
  systemInformation = answer
  const wrapper = await open()
  expect(disabled(wrapper)).toEqual(both(true))
  for (const hint of hints(wrapper)) {
    expect(hint).toContain('CSV import and export need OPNsense 26.7.8 or later.')
    expect(hint).toContain("Could not read the firewall's version.")
    expect(hint).toContain(cause)
  }

  systemInformation = runs('26.7.8')
  const refresh = async () => {
    await wrapper.get('button[aria-label="Refresh"]').trigger('click')
    await flushPromises()
  }
  await refresh()
  expect(disabled(wrapper)).toEqual(both(false))
  expect(hints(wrapper)).toEqual(both(undefined))

  // A version that is known is not asked for again.
  await refresh()
  expect(vi.mocked(getJson).mock.calls.filter(([path]) => path === versionPath)).toHaveLength(2)
})
