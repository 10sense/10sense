import { recordToasts } from '@/tests/toasts'
import { optionLabels, chosenValue } from '@/tests/select'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { getJson, postJson, postSearch } from '@/lib/api'
import { bus } from '@/lib/bus'
import { saveText } from '@/lib/download'
import type { Message } from '@shared/i18n/message'
import { rendered } from '@/tests/messages'
import blankFixture from '@/tests/fixtures/settings/trust-cert-get.json'
import searchFixture from '@/tests/fixtures/settings/trust-cert-search.handmade.json'
import { INVALID_HINT, saveHint } from '@/tests/saveButton'
import CertificateCreate from '../CertificateCreate.vue'
import { button, cards, enter, labels, query, submit, title } from './helpers'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
vi.mock('@/lib/download', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/download')>()),
  saveText: vi.fn(),
}))

enableAutoUnmount(afterEach)

const list = '/settings/certificates/certificates'
/** Not a key: a text to look for. */
const KEY = '-----BEGIN PRIVATE KEY-----\nNOT-A-REAL-KEY\n-----END PRIVATE KEY-----'

const isCheck = (path: unknown) => String(path).startsWith('/tensense/model/')

/** What the requests that save are answered; the live checks are answered `ok`. */
const answerSaves = (answer: unknown) =>
  vi
    .mocked(postJson)
    .mockReset()
    .mockImplementation(async (path) => (isCheck(path) ? { result: 'ok' } : answer))

beforeEach(() => {
  document.body.innerHTML = ''
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) =>
      structuredClone(path === '/trust/cert/get' ? blankFixture : { city: 'Berlin' })
    )
  answerSaves({ result: 'saved', uuid: 'new' })
  vi.mocked(postSearch).mockReset().mockResolvedValue(searchFixture)
  vi.mocked(saveText).mockReset()
})

async function open() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: list, component: { template: '<div />' } },
      { path: `${list}/create`, component: CertificateCreate },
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

const methods = () => optionLabels(query('#certificate-action'))

/** The requests that save; the live checks post too. */
const saves = () => vi.mocked(postJson).mock.calls.filter(([path]) => !isCheck(path))
/** The live checks. */
const checks = () => vi.mocked(postJson).mock.calls.filter(([path]) => isCheck(path))

/** What the form sends: the one request to add. */
const sent = () => (saves()[0]![1] as { cert: Record<string, string> }).cert

describe('CertificateCreate', () => {
  it('opens as an internal certificate, with the four methods that apply to a new one', async () => {
    await open()

    expect(title()).toBe('Add certificate')
    expect(methods()).toEqual([
      'Create an internal Certificate',
      'Create a Certificate Signing Request',
      'Import an existing Certificate',
      'Sign a Certificate Signing Request',
    ])
    expect(cards()).toEqual(['Certificate', 'Key', 'General', 'Alternative names'])
    expect(labels()).toEqual([
      'Method*(required)',
      'Description*(required)',
      'Type*(required)',
      'Private key location*(required)',
      'Key type*(required)',
      'Digest algorithm*(required)',
      'Issuer',
      'Lifetime (days)*(required)',
      'Country code*(required)',
      'State or province',
      'City',
      'Organization',
      'Organizational unit',
      'Email address',
      'Common name',
      'OCSP URI',
      'DNS domain names',
      'IP addresses',
      'URIs',
      'Email addresses',
    ])
    expect(query<HTMLInputElement>('#certificate-lifetime')!.value).toBe('397')
  })

  it('shows the cards of the method that is chosen', async () => {
    await open()

    await enter('certificate-action', 'external')
    expect(cards()).toEqual(['Certificate', 'Key', 'General', 'Alternative names'])
    expect(labels()).toEqual([
      'Method*(required)',
      'Description*(required)',
      'Key type*(required)',
      'Digest algorithm*(required)',
      'Country code*(required)',
      'State or province',
      'City',
      'Organization',
      'Organizational unit',
      'Email address',
      'Common name',
      'DNS domain names',
      'IP addresses',
      'URIs',
      'Email addresses',
    ])

    await enter('certificate-action', 'import')
    expect(cards()).toEqual(['Certificate', 'Certificate (PEM format)'])
    expect(labels()).toEqual([
      'Method*(required)',
      'Description*(required)',
      'Certificate data',
      'Private key data',
    ])

    await enter('certificate-action', 'sign_csr')
    expect(cards()).toEqual([
      'Certificate',
      'Key',
      'Certificate signing request',
      'Alternative names',
    ])
    expect(labels()).toEqual([
      'Method*(required)',
      'Description*(required)',
      'Type*(required)',
      'Digest algorithm*(required)',
      'Issuer',
      'Lifetime (days)*(required)',
      'Certificate signing request',
      'DNS domain names',
      'IP addresses',
      'URIs',
      'Email addresses',
    ])

    await enter('certificate-action', 'internal')
    expect(labels()).toContain('OCSP URI')
  })

  it('keeps what was typed in the fields that the methods share', async () => {
    await open()
    await enter('certificate-descr', 'Web')
    await enter('certificate-commonname', 'fw')
    await enter('certificate-altnames_dns', 'fw.example')

    await enter('certificate-action', 'external')
    expect(query<HTMLInputElement>('#certificate-commonname')!.value).toBe('fw')
    expect(query<HTMLTextAreaElement>('#certificate-altnames_dns')!.value).toBe('fw.example')

    await enter('certificate-action', 'import')
    expect(query<HTMLInputElement>('#certificate-descr')!.value).toBe('Web')
    await enter('certificate-action', 'internal')
    expect(query<HTMLInputElement>('#certificate-commonname')!.value).toBe('fw')
  })

  it('creates an internal certificate from the fields of its method, and closes', async () => {
    const { path } = await open()
    await enter('certificate-descr', 'Web')
    await enter('certificate-commonname', 'fw')
    await enter('certificate-altnames_dns', 'fw\nfw.example')
    await submit()

    expect(saves()).toEqual([
      ['/trust/cert/add', expect.anything(), undefined, { timeout: 120_000 }],
    ])
    expect(sent()).toEqual({
      action: 'internal',
      descr: 'Web',
      cert_type: 'usr_cert',
      private_key_location: 'firewall',
      key_type: '2048',
      digest: 'sha256',
      caref: '',
      lifetime: '397',
      country: 'NL',
      state: '',
      city: '',
      organization: '',
      organizationalunit: '',
      email: '',
      commonname: 'fw',
      ocsp_uri: '',
      altnames_dns: 'fw\nfw.example',
      altnames_ip: '',
      altnames_uri: '',
      altnames_email: '',
    })
    expect(path()).toBe(list)
  })

  it('sends only the fields of the method it ends on', async () => {
    await open()
    await enter('certificate-descr', 'Imported')
    await enter('certificate-commonname', 'Typed for another method')
    await enter('certificate-action', 'import')
    await enter('certificate-crt_payload', 'CERT')
    await submit()

    expect(sent()).toEqual({
      action: 'import',
      descr: 'Imported',
      crt_payload: 'CERT',
      prv_payload: '',
    })
  })

  it('creates a signing request without an issuer', async () => {
    await open()
    await enter('certificate-action', 'external')
    await enter('certificate-descr', 'Request')
    await submit()
    expect(sent()).toMatchObject({ action: 'external', descr: 'Request' })
    expect(sent()).not.toHaveProperty('caref')
    expect(sent()).not.toHaveProperty('cert_type')
  })

  describe('signing a request', () => {
    it('offers the authorities but not "self-signed", and starts with the first', async () => {
      await open()
      await enter('certificate-action', 'sign_csr')

      expect(optionLabels(query('#certificate-caref'))).toEqual(['froggleca', 'infraca'])
      expect(chosenValue(query('#certificate-caref'))).toBe('6b17224b09bf4')
    })

    it('goes back to self-signed when the method changes back to internal', async () => {
      await open()
      await enter('certificate-action', 'sign_csr')
      await enter('certificate-action', 'internal')
      expect(chosenValue(query('#certificate-caref'))).toBe('')
    })

    it('keeps an issuer that the user chose', async () => {
      await open()
      await enter('certificate-action', 'sign_csr')
      await enter('certificate-caref', '6b17225f884d9')
      await enter('certificate-action', 'internal')
      expect(chosenValue(query('#certificate-caref'))).toBe('6b17225f884d9')
    })

    it('sends the request, the issuer and no subject', async () => {
      await open()
      await enter('certificate-descr', 'Signed')
      await enter('certificate-action', 'sign_csr')
      await enter('certificate-csr_payload', 'CSR')
      await submit()

      expect(sent()).toEqual({
        action: 'sign_csr',
        descr: 'Signed',
        cert_type: 'usr_cert',
        digest: 'sha256',
        caref: '6b17224b09bf4',
        lifetime: '397',
        csr_payload: 'CSR',
        altnames_dns: '',
        altnames_ip: '',
        altnames_uri: '',
        altnames_email: '',
      })
    })
  })

  it('fills in the subject when an issuer is chosen for an internal certificate', async () => {
    await open()
    await enter('certificate-caref', '6b17224b09bf4')
    expect(getJson).toHaveBeenCalledWith('/trust/cert/ca_info/{caref}', { caref: '6b17224b09bf4' })
    expect(query<HTMLInputElement>('#certificate-city')!.value).toBe('Berlin')
  })

  describe('a private key to import', () => {
    it('is sent with the certificate, and shown nowhere else', async () => {
      await open()
      await enter('certificate-descr', 'Imported')
      await enter('certificate-action', 'import')
      await enter('certificate-crt_payload', 'CERT')
      await enter('certificate-prv_payload', KEY)
      await submit()

      expect(sent().prv_payload).toBe(KEY)
      expect(document.body.textContent).not.toContain('NOT-A-REAL-KEY')
    })

    it('is not kept when the method changes to one that does not import', async () => {
      await open()
      await enter('certificate-action', 'import')
      await enter('certificate-prv_payload', KEY)
      await enter('certificate-action', 'internal')
      await enter('certificate-action', 'import')
      expect(query<HTMLTextAreaElement>('#certificate-prv_payload')!.value).toBe('')

      await enter('certificate-crt_payload', 'CERT')
      await enter('certificate-action', 'external')
      await submit()
      expect(saves()).toHaveLength(1)
      expect(JSON.stringify(vi.mocked(postJson).mock.calls)).not.toContain('NOT-A-REAL-KEY')
    })
  })

  describe('the key that the firewall does not keep', () => {
    it('is saved as a file straight from the answer, and the drawer closes', async () => {
      answerSaves({ result: 'saved', uuid: 'new', private_key: KEY })
      const { path } = await open()
      await enter('certificate-descr', 'Web')
      await enter('certificate-private_key_location', 'local')
      await submit()

      expect(sent().private_key_location).toBe('local')
      expect(saveText).toHaveBeenCalledExactlyOnceWith(KEY, 'Web_prv.pem')
      expect(document.body.textContent).not.toContain('NOT-A-REAL-KEY')
      expect(path()).toBe(list)
    })

    it('tells the user the certificate exists when the file could not be saved', async () => {
      answerSaves({ result: 'saved', uuid: 'new', private_key: KEY })
      vi.mocked(saveText).mockImplementation(() => {
        throw new Error('no space')
      })
      await open()
      await enter('certificate-descr', 'Web')
      const emit = vi.spyOn(bus, 'emit')
      await submit()

      // Created, so the drawer closes; the message says the key is lost, not that nothing was made.
      const notices = emit.mock.calls as unknown as [
        string,
        { severity: string; message: Message[] },
      ][]
      const danger = notices.find(([, notice]) => notice.severity === 'danger')![1]
      expect(rendered(danger.message)).toMatch(
        /^The certificate "Web" was created, but its private key could not be saved/
      )
      expect(JSON.stringify(emit.mock.calls)).not.toContain('NOT-A-REAL-KEY')
      emit.mockRestore()
    })
  })

  it('puts the firewall’s messages on the fields and stays open', async () => {
    answerSaves({
      result: 'failed',
      validations: { 'cert.descr': 'Description is required.' },
    })
    const { path } = await open()
    await enter('certificate-commonname', 'fw')
    await submit()

    const input = query('#certificate-descr')!
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(input.getAttribute('aria-describedby')).toBe('certificate-descr-error')
    expect(path()).toBe(`${list}/create`)
  })

  it('has the firewall check the fields of the chosen method as they are edited', async () => {
    await open()
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'cert.lifetime': ['Invalid integer value.'] },
    })
    await enter('certificate-lifetime', 'abc')
    // The rule's own message shows first, then the firewall's.
    await vi.waitFor(() =>
      expect(query('#certificate-lifetime-error')?.textContent?.trim()).toBe(
        'Invalid integer value.'
      )
    )
    expect(query('#certificate-lifetime')!.getAttribute('aria-invalid')).toBe('true')
    expect(postJson).toHaveBeenLastCalledWith(
      '/tensense/model/validate/{module}/{controller}/{path}',
      { cert: expect.objectContaining({ action: 'internal', lifetime: 'abc' }) },
      { module: 'trust', controller: 'cert', path: 'cert' }
    )
    // The check is not a save.
    expect(saves()).toEqual([])
    expect(saveHint()).toBe(INVALID_HINT)
  })

  it('never sends a private key to the check, which still sees the certificate', async () => {
    await open()
    await enter('certificate-action', 'import')
    await enter('certificate-crt_payload', 'CERT')
    await enter('certificate-prv_payload', KEY)
    await vi.waitFor(() =>
      expect(checks().at(-1)![1]).toMatchObject({
        cert: { action: 'import', crt_payload: 'CERT' },
      })
    )
    expect(JSON.stringify(checks())).not.toContain('NOT-A-REAL-KEY')
  })

  it('says why the options could not be loaded, and has nothing to save', async () => {
    const { errors } = recordToasts()
    vi.mocked(getJson).mockRejectedValue(new Error('down'))
    await open()
    // Inline in the drawer, not as a toast.
    expect(errors()).toEqual([])
    const alert = [...document.querySelectorAll('.route-drawer [role=alert]')].find((el) =>
      el.textContent?.includes('Could not load the options for a new certificate.')
    )
    expect(alert).toBeDefined()
    expect([...alert!.querySelectorAll('button')].map((b) => b.textContent?.trim())).toEqual([
      'Retry',
    ])
    expect(button('Save')).toBeUndefined()
  })
})
