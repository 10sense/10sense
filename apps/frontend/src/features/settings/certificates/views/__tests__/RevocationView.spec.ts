import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postSearch } from '@/lib/api'
import getFixture from '@/tests/fixtures/settings/trust-crl-get-list.handmade.json'
import authorityFixture from '@/tests/fixtures/settings/trust-ca-search.handmade.json'
import searchFixture from '@/tests/fixtures/settings/trust-crl-search.handmade.json'
import RevocationView from '../RevocationView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))

enableAutoUnmount(afterEach)

const LAB = '6b17224b09bf4'

let search: unknown
/** The calls of `get` that wait for the spec: resolve them to give the count. */
let open: { id: string; resolve(answer: unknown): void; reject(): void }[]

beforeEach(() => {
  document.body.innerHTML = ''
  search = searchFixture
  open = []
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation((path, params) => {
      if (path === '/trust/crl/search') return Promise.resolve(structuredClone(search))
      return new Promise((resolve, reject) =>
        open.push({ id: params!.caref!, resolve, reject: () => reject(new Error('down')) })
      )
    })
  vi.mocked(postSearch).mockReset().mockResolvedValue(authorityFixture)
})

async function show() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:path(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/')
  mount(RevocationView, {
    attachTo: document.body,
    global: { plugins: [createPinia(), router] },
  })
  await flushPromises()
}

const rowsOf = () =>
  [...document.querySelectorAll('tbody tr')].map((tr) =>
    [...tr.children].map((cell) => cell.textContent?.replace(/\s+/g, ' ').trim())
  )

describe('RevocationView', () => {
  it('shows the authorities at once, and a count that is loading, with no list where there is none', async () => {
    await show()

    expect([...document.querySelectorAll('thead th')].map((th) => th.textContent?.trim())).toEqual([
      'Authority',
      'Revoked',
    ])
    expect(rowsOf()).toEqual([
      ['froggleca', ''],
      ['infraca', 'No list'],
    ])
    expect(
      document.querySelector('tbody [role=progressbar]')?.getAttribute('aria-label')
    ).toContain('Counting')
    // Only the authority with a list is asked.
    expect(open.map(({ id }) => id)).toEqual([LAB])
  })

  it('fills in the count when it arrives', async () => {
    await show()
    open[0]!.resolve({ crl: { ...getFixture.crl } })
    await flushPromises()
    expect(rowsOf()[0]).toEqual(['froggleca', '1'])
  })

  it('leaves the table intact when a count fails, and offers to try again for that row', async () => {
    await show()
    open[0]!.reject()
    await flushPromises()

    expect(rowsOf()).toEqual([
      ['froggleca', 'The count could not be loaded.Retry'],
      ['infraca', 'No list'],
    ])
    expect(document.querySelector('.v-alert')).toBeNull()

    document.querySelector<HTMLButtonElement>('tbody button')!.click()
    await flushPromises()
    expect(open).toHaveLength(2)
    open[1]!.resolve({ crl: { ...getFixture.crl } })
    await flushPromises()
    expect(rowsOf()[0]).toEqual(['froggleca', '1'])
  })

  it('links every row to the drawer of its authority', async () => {
    await show()
    const links = [...document.querySelectorAll<HTMLAnchorElement>('tbody a')]
    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      `/settings/certificates/revocation/edit/${LAB}`,
      '/settings/certificates/revocation/edit/6b17225f884d9',
    ])
  })

  it('says that there are no authorities, and links to the tab for them', async () => {
    search = { rows: [] }
    vi.mocked(postSearch).mockResolvedValue({ rows: [] })
    await show()

    expect(document.body.textContent).toContain('There are no certificate authorities.')
    expect(
      document
        .querySelector('.v-empty-state a[href="/settings/certificates/authorities"]')
        ?.textContent?.trim()
    ).toBe('Open Authorities')
    expect(document.querySelector('table')).toBeNull()
  })

  it('has no Save button: the list is edited in its drawer', async () => {
    await show()
    expect(
      [...document.querySelectorAll('button')].some((b) => /save/i.test(b.textContent ?? ''))
    ).toBe(false)
  })
})
