import { recordToasts } from '@/tests/toasts'
import { optionLabels } from '@/tests/select'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { getJson, postJson, postSearch } from '@/lib/api'
import blankFixture from '@/tests/fixtures/settings/trust-ca-get.json'
import searchFixture from '@/tests/fixtures/settings/trust-ca-search.handmade.json'
import { INVALID_HINT, saveHint } from '@/tests/saveButton'
import AuthorityCreate from '../AuthorityCreate.vue'
import { button, cards, enter, labels, query, submit, title } from './helpers'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))

enableAutoUnmount(afterEach)

const list = '/settings/certificates/authorities'
/** Not a key: a text to look for. */
const KEY = '-----BEGIN PRIVATE KEY-----\nNOT-A-REAL-KEY\n-----END PRIVATE KEY-----'

beforeEach(() => {
  document.body.innerHTML = ''
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) =>
      structuredClone(path === '/trust/ca/get' ? blankFixture : { city: 'Berlin' })
    )
  vi.mocked(postJson)
    .mockReset()
    .mockImplementation(async (path) =>
      String(path).startsWith('/tensense/model/')
        ? { result: 'ok' }
        : { result: 'saved', uuid: 'new' }
    )
  vi.mocked(postSearch).mockReset().mockResolvedValue(searchFixture)
})

async function open() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: list, component: { template: '<div />' } },
      { path: `${list}/create`, component: AuthorityCreate },
    ],
  })
  await router.push(`${list}/create`)
  mount(RouterView, {
    attachTo: document.body,
    global: { plugins: [createPinia(), router], stubs: { transition: false } },
  })
  await flushPromises()
  return { path: () => router.currentRoute.value.path }
}

const methods = () => optionLabels(query('#authority-action'))

/** The requests that save; the live checks post too. */
const saves = () =>
  vi.mocked(postJson).mock.calls.filter(([path]) => !String(path).startsWith('/tensense/model/'))
/** The live checks. */
const checks = () =>
  vi.mocked(postJson).mock.calls.filter(([path]) => String(path).startsWith('/tensense/model/'))

/** The check passes; only the save is refused. */
const refuseSaves = (validations: Record<string, string>) =>
  vi
    .mocked(postJson)
    .mockImplementation(async (path) =>
      String(path).startsWith('/tensense/model/')
        ? { result: 'ok' }
        : { result: 'failed', validations }
    )

/** What the form sends: the one request to add. */
const sent = () => (saves()[0]![1] as { ca: Record<string, string> }).ca

describe('AuthorityCreate', () => {
  it('opens as an internal authority, with the methods of the firewall', async () => {
    await open()

    expect(title()).toBe('Add authority')
    expect(methods()).toEqual([
      'Create an internal Certificate Authority',
      'Import an existing Certificate Authority',
      'Create an OCSP signing certificate',
    ])
    expect(cards()).toEqual(['Authority', 'Key', 'General'])
    expect(labels().slice(0, 3)).toEqual([
      'Method*(required)',
      'Description*(required)',
      'Key type*(required)',
    ])
    expect(labels()).toContain('OCSP URI')
    expect(query<HTMLInputElement>('#authority-lifetime')!.value).toBe('825')
  })

  it('shows the cards of the method that is chosen', async () => {
    await open()

    await enter('authority-action', 'existing')
    expect(cards()).toEqual(['Authority', 'Certificate (PEM format)'])
    expect(labels()).toEqual([
      'Method*(required)',
      'Description*(required)',
      'Certificate data',
      'Private key data',
    ])

    await enter('authority-action', 'ocsp')
    expect(cards()).toEqual(['Authority', 'Key', 'General'])
    expect(labels()).not.toContain('OCSP URI')

    await enter('authority-action', 'internal')
    expect(labels()).toContain('OCSP URI')
  })

  it('keeps what was typed in the fields that the methods share', async () => {
    await open()
    await enter('authority-descr', 'Sub CA')
    await enter('authority-commonname', 'Sub CA')
    await enter('authority-state', 'Berlin')

    await enter('authority-action', 'ocsp')
    expect(query<HTMLInputElement>('#authority-commonname')!.value).toBe('Sub CA')
    expect(query<HTMLInputElement>('#authority-state')!.value).toBe('Berlin')

    // The description is shared with the import, which has no subject to show.
    await enter('authority-action', 'existing')
    expect(query<HTMLInputElement>('#authority-descr')!.value).toBe('Sub CA')

    await enter('authority-action', 'internal')
    expect(query<HTMLInputElement>('#authority-commonname')!.value).toBe('Sub CA')
  })

  it('creates an internal authority from the fields of its method, and closes', async () => {
    const { path } = await open()
    await enter('authority-descr', 'Sub CA')
    await enter('authority-commonname', 'Sub CA')
    await submit()

    expect(saves()).toEqual([['/trust/ca/add', expect.anything(), undefined, { timeout: 120_000 }]])
    expect(sent()).toEqual({
      action: 'internal',
      descr: 'Sub CA',
      key_type: '2048',
      digest: 'sha256',
      caref: '',
      lifetime: '825',
      country: 'NL',
      state: '',
      city: '',
      organization: '',
      organizationalunit: '',
      email: '',
      commonname: 'Sub CA',
      ocsp_uri: '',
    })
    expect(path()).toBe(list)
  })

  it('sends only the fields of the method it ends on', async () => {
    await open()
    await enter('authority-descr', 'Imported')
    await enter('authority-commonname', 'Typed for another method')
    await enter('authority-action', 'existing')
    await enter(
      'authority-crt_payload',
      '-----BEGIN CERTIFICATE-----\nX\n-----END CERTIFICATE-----'
    )
    await submit()

    expect(sent()).toEqual({
      action: 'existing',
      descr: 'Imported',
      crt_payload: '-----BEGIN CERTIFICATE-----\nX\n-----END CERTIFICATE-----',
      prv_payload: '',
    })
  })

  it('sends an OCSP signing certificate without an OCSP address', async () => {
    await open()
    await enter('authority-descr', 'OCSP')
    await enter('authority-ocsp_uri', 'http://typed.example.org')
    await enter('authority-action', 'ocsp')
    await submit()

    expect(sent()).toMatchObject({ action: 'ocsp', descr: 'OCSP' })
    expect(sent()).not.toHaveProperty('ocsp_uri')
  })

  it('fills in the subject when an issuer is chosen', async () => {
    await open()
    await enter('authority-caref', '6b17224b09bf4')
    expect(getJson).toHaveBeenCalledWith('/trust/ca/ca_info/{caref}', { caref: '6b17224b09bf4' })
    expect(query<HTMLInputElement>('#authority-city')!.value).toBe('Berlin')
  })

  describe('a private key to import', () => {
    it('is sent with the certificate, and shown nowhere else', async () => {
      await open()
      await enter('authority-descr', 'Imported')
      await enter('authority-action', 'existing')
      await enter('authority-crt_payload', 'CERT')
      await enter('authority-prv_payload', KEY)
      await submit()

      expect(sent().prv_payload).toBe(KEY)
      // Only the field holds it.
      expect(document.body.textContent).not.toContain('NOT-A-REAL-KEY')
    })

    it('is not kept when the method changes to one that does not import', async () => {
      await open()
      await enter('authority-action', 'existing')
      await enter('authority-prv_payload', KEY)
      await enter('authority-action', 'internal')
      await enter('authority-action', 'existing')
      expect(query<HTMLTextAreaElement>('#authority-prv_payload')!.value).toBe('')

      await enter('authority-crt_payload', 'CERT')
      await enter('authority-action', 'ocsp')
      await submit()
      expect(saves()).toHaveLength(1)
      expect(JSON.stringify(vi.mocked(postJson).mock.calls)).not.toContain('NOT-A-REAL-KEY')
    })

    it('is never sent to the check, which still sees the certificate', async () => {
      await open()
      await enter('authority-action', 'existing')
      await enter('authority-crt_payload', 'CERT')
      await enter('authority-prv_payload', KEY)
      await vi.waitFor(() =>
        expect(checks().at(-1)![1]).toMatchObject({
          ca: { action: 'existing', crt_payload: 'CERT' },
        })
      )
      expect(JSON.stringify(checks())).not.toContain('NOT-A-REAL-KEY')
    })

    it('is not in the message when the firewall refuses the import', async () => {
      refuseSaves({ 'ca.crt_payload': 'Not a certificate.' })
      const { path } = await open()
      await enter('authority-action', 'existing')
      await enter('authority-prv_payload', KEY)
      await submit()

      expect(query('#authority-crt_payload')!.getAttribute('aria-invalid')).toBe('true')
      expect(document.body.textContent).not.toContain('NOT-A-REAL-KEY')
      expect(path()).toBe(`${list}/create`)
    })
  })

  it('puts the firewall’s messages on the fields and stays open', async () => {
    refuseSaves({ 'ca.descr': 'Description is required.' })
    const { path } = await open()
    await enter('authority-commonname', 'Sub CA')
    await submit()

    const input = query('#authority-descr')!
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(input.getAttribute('aria-describedby')).toBe('authority-descr-error')
    expect(path()).toBe(`${list}/create`)
  })

  it('has the firewall check the fields of the chosen method as they are edited', async () => {
    await open()
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'ca.lifetime': ['Invalid integer value.'] },
    })
    await enter('authority-lifetime', 'abc')
    // The rule's own message shows first, then the firewall's.
    await vi.waitFor(() =>
      expect(query('#authority-lifetime-error')?.textContent?.trim()).toBe('Invalid integer value.')
    )
    expect(query('#authority-lifetime')!.getAttribute('aria-invalid')).toBe('true')
    expect(postJson).toHaveBeenLastCalledWith(
      '/tensense/model/validate/{module}/{controller}/{path}',
      { ca: expect.objectContaining({ action: 'internal', lifetime: 'abc' }) },
      { module: 'trust', controller: 'ca', path: 'ca' }
    )
    // The check is not a save.
    expect(saves()).toEqual([])
    expect(saveHint()).toBe(INVALID_HINT)
  })

  it('says why the options could not be loaded, and has nothing to save', async () => {
    const { errors } = recordToasts()
    vi.mocked(getJson).mockRejectedValue(new Error('down'))
    await open()
    // Inline in the drawer, not as a toast.
    expect(errors()).toEqual([])
    const alert = [...document.querySelectorAll('.route-drawer [role=alert]')].find((el) =>
      el.textContent?.includes('Could not load the options for a new authority.')
    )
    expect(alert).toBeDefined()
    expect([...alert!.querySelectorAll('button')].map((b) => b.textContent?.trim())).toEqual([
      'Retry',
    ])
    expect(button('Save')).toBeUndefined()
  })
})
