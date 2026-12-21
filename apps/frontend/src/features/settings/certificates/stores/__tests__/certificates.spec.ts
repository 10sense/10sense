import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError, type AxiosResponse } from 'axios'
import { getJson, postJson, postSearch } from '@/lib/api'
import { bus } from '@/lib/bus'
import { saveBase64, saveText } from '@/lib/download'
import type { Message } from '@shared/i18n/message'
import { rendered, rendersAs } from '@/tests/messages'
import blankFixture from '@/tests/fixtures/settings/trust-cert-get.json'
import caInfoFixture from '@/tests/fixtures/settings/trust-cert-ca_info.json'
import caListFixture from '@/tests/fixtures/settings/trust-cert-ca_list.json'
import existingFixture from '@/tests/fixtures/settings/trust-cert-get-existing.handmade.json'
import dumpFixture from '@/tests/fixtures/settings/trust-cert-raw_dump.handmade.json'
import fileFixture from '@/tests/fixtures/settings/trust-cert-generate_file.handmade.json'
import searchFixture from '@/tests/fixtures/settings/trust-cert-search.handmade.json'
import {
  CertificateItemSchema,
  CertificateSearchSchema,
} from '@shared/zod/settings/certificates/certificates.dto'
import { useCertificatesStore } from '../certificates'
import type { ModelValuesOf } from '@/lib/modelSchema'
import { certificateModel } from '../../models'
import { reissueOffered, type CertificateNewForm } from '../certificateWire'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
// Saving a file needs a browser.
vi.mock('@/lib/download', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/download')>()),
  saveText: vi.fn(),
  saveBase64: vi.fn(),
}))

const emit = vi.spyOn(bus, 'emit')
/** The notifications that were emitted. */
const notified = () =>
  (
    emit.mock.calls as unknown as [string, { severity: string; message: Message | Message[] }][]
  ).map(([, notice]) => notice)
const logError = vi.spyOn(console, 'error')

const webId = searchFixture.rows[0]!.uuid
const SLOW = { timeout: 120_000 }
/** Not a key: a text to look for. */
const KEY = '-----BEGIN PRIVATE KEY-----\nNOT-A-REAL-KEY\n-----END PRIVATE KEY-----'

const refused = (errorMessage: string) =>
  new AxiosError('500', '500', undefined, undefined, {
    status: 500,
    data: { errorMessage },
  } as AxiosResponse)

type Existing = typeof existingFixture
/** The record as the firewall loads it, with what the spec says it holds. */
function record(
  content: { crt?: boolean; csr?: boolean; key?: boolean } = { crt: true, key: true }
): Existing {
  const cert = structuredClone(existingFixture.cert)
  cert.crt_payload = content.crt ? existingFixture.cert.crt_payload : ''
  ;(cert as Record<string, unknown>).csr_payload = content.csr ? 'CSR-PEM' : ''
  ;(cert as Record<string, unknown>).prv_payload = content.key ? KEY : ''
  return { cert }
}

let store: ReturnType<typeof useCertificatesStore>

/** What reissuing the open certificate would do. */
const offer = () =>
  reissueOffered(store.editor.detail!.form as ModelValuesOf<typeof certificateModel>)
let answers: Record<string, unknown>

beforeEach(() => {
  setActivePinia(createPinia())
  emit.mockClear()
  logError.mockReset()
  vi.mocked(saveText).mockReset()
  vi.mocked(saveBase64).mockReset()
  answers = {
    '/trust/cert/get': blankFixture,
    '/trust/cert/get/{uuid}': record(),
    '/trust/cert/raw_dump/{uuid}': dumpFixture,
    '/trust/cert/ca_list': caListFixture,
    '/trust/cert/ca_info/{caref}': caInfoFixture,
  }
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => structuredClone(answers[path]))
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'saved' })
  vi.mocked(postSearch).mockReset().mockResolvedValue(searchFixture)
  store = useCertificatesStore()
})
afterEach(() => logError.mockReset())

describe('the schemas of certificates', () => {
  it('parse the captured blank record', () => {
    const { cert } = CertificateItemSchema.parse(blankFixture)
    expect(cert).toMatchObject({ lifetime: '397', has_key: false, in_use: '0' })
    expect(Object.keys(cert.country ?? {})).toHaveLength(249)
  })

  it('parse a search answer', () => {
    expect(CertificateSearchSchema.parse(searchFixture).rows).toHaveLength(3)
  })

  it('leave the private key out of what they return', () => {
    const { cert } = CertificateItemSchema.parse(record())
    expect(cert.has_key).toBe(true)
    expect(JSON.stringify(cert)).not.toContain('NOT-A-REAL-KEY')
    expect(cert).not.toHaveProperty('prv_payload')
  })

  it('leave the key of a row out', () => {
    const rows = CertificateSearchSchema.parse({
      rows: [{ ...searchFixture.rows[0], prv: 'BASE64-KEY', prv_payload: KEY }],
    })
    expect(JSON.stringify(rows)).not.toContain('NOT-A-REAL-KEY')
    expect(JSON.stringify(rows)).not.toContain('BASE64-KEY')
  })
})

describe('certificate list', () => {
  it('loads every row and names its issuer', async () => {
    await store.list.load()

    expect(postSearch).toHaveBeenCalledExactlyOnceWith('/trust/cert/search')
    expect(store.list.rows).toEqual([
      {
        id: webId,
        name: 'Web GUI TLS certificate',
        issuer: { kind: 'authority', name: 'froggleca' },
        validTo: 1827619200,
      },
      {
        id: searchFixture.rows[1]!.uuid,
        name: 'Self-signed sample',
        issuer: { kind: 'self_signed' },
        validTo: 1893456000,
      },
      // An issuer that is not among the authorities, and no date.
      {
        id: searchFixture.rows[2]!.uuid,
        name: 'Imported sample',
        issuer: { kind: 'unknown' },
        validTo: null,
      },
    ])
  })

  it('lists the rows without issuer names when the authorities cannot be asked', async () => {
    vi.mocked(getJson).mockRejectedValue(new Error('down'))
    await store.list.load()
    expect(store.list.error).toBeNull()
    expect(store.list.rows[0]!.issuer).toEqual({ kind: 'unknown' })
  })

  it('says why it could not load', async () => {
    vi.mocked(postSearch).mockRejectedValue(new Error('down'))
    await store.list.load()
    expect(rendered(store.list.error)).toBe(
      'Could not load the certificates. Check the connection to the firewall.'
    )
  })
})

describe('certificate editor', () => {
  it('opens a certificate: its details, its certificate and what openssl says of it', async () => {
    await store.editor.open(webId)

    expect(getJson).toHaveBeenCalledWith('/trust/cert/get/{uuid}', { uuid: webId })
    expect(getJson).toHaveBeenCalledWith('/trust/cert/raw_dump/{uuid}', { uuid: webId })
    expect(store.editor.detail?.id).toBe(webId)
    expect(store.editor.detail?.form).toMatchObject({
      descr: 'Web GUI TLS certificate',
      cert_type: 'server_cert',
      digest: 'sha256',
      country: 'NL',
      state: 'Sample',
      city: 'Sample',
      organization: 'Example',
      organizationalunit: '',
      email: '',
      commonname: 'fw01.lab.internal',
      altnames_dns: 'fw01.lab.internal\nfw01',
      altnames_ip: '',
      altnames_uri: '',
      altnames_email: '',
      crt_payload: existingFixture.cert.crt_payload,
      csr_payload: '',
      valid_from: '1796083200',
      valid_to: '1827619200',
      in_use: '0',
      has_key: '1',
      key_encrypted: '',
      info: dumpFixture.stdout,
    })
    // The labels are the firewall's.
    expect(store.editor.detail?.options.cert_type).toContainEqual({
      value: 'server_cert',
      label: 'Server Certificate',
    })
    expect(offer()).toEqual({
      available: true,
      // 365 days between the dates, the purpose and the digest of the record.
      wire: { action: 'reissue', cert_type: 'server_cert', lifetime: '365', digest: 'sha256' },
    })
  })

  it('keeps nothing of the key', async () => {
    await store.editor.open(webId)
    expect(JSON.stringify(store.editor.detail)).not.toContain('NOT-A-REAL-KEY')
  })

  it('does not reissue a certificate that has no country in its name', async () => {
    // The model defaults the country to NL; the certificate's own name has no C.
    const item = record()
    item.cert.name = '/CN=fw01.lab.internal'
    answers['/trust/cert/get/{uuid}'] = item
    await store.editor.open(webId)
    expect(offer()).toEqual({ available: false, reason: 'no_country' })
  })

  it('opens without the info when asking for it fails', async () => {
    vi.mocked(getJson).mockImplementation(async (path) => {
      if (path === '/trust/cert/raw_dump/{uuid}') throw new Error('down')
      return structuredClone(answers[path])
    })
    await store.editor.open(webId)
    expect(store.editor.loadError).toBeNull()
    expect(store.editor.detail?.form.info).toBe('')
  })

  it('does not log the key when the answer is not as expected', async () => {
    logError.mockImplementation(() => {})
    answers['/trust/cert/get/{uuid}'] = { cert: { descr: 7, prv_payload: KEY } }
    await store.editor.open(webId)
    expect(store.editor.loadError).not.toBeNull()
    expect(JSON.stringify(logError.mock.calls)).not.toContain('NOT-A-REAL-KEY')
  })

  describe('saving the description posts an action that changes neither certificate nor key', () => {
    const body = (action: string, extra: Record<string, string> = {}) => [
      '/trust/cert/set/{uuid}',
      { cert: { action, descr: 'New', ...extra } },
      { uuid: webId },
      SLOW,
    ]

    it.each([
      ['a certificate with its key (loads as reissue)', { crt: true, key: true }],
      ['a certificate only (loads as manual)', { crt: true }],
      [
        'a certificate issued from a signed request, no key (loads as sign_csr)',
        { crt: true, csr: true },
      ],
      [
        'a certificate whose request was signed elsewhere (loads as import_csr)',
        { crt: true, csr: true, key: true },
      ],
    ])('%s: import', async (_, content) => {
      answers['/trust/cert/get/{uuid}'] = record(content)
      await store.editor.open(webId)
      expect(await store.editor.save({ descr: 'New' })).toBe(true)

      expect(postJson).toHaveBeenCalledExactlyOnceWith(...body('import'))
      expect(emit).toHaveBeenCalledWith('notify', {
        severity: 'success',
        message: rendersAs('Certificate "New" saved.'),
      })
    })

    it.each([
      ['a pending request with its key (loads as import_csr)', { csr: true, key: true }],
      ['a request only (loads as sign_csr)', { csr: true }],
      ['a key only (loads as internal)', { key: true }],
    ])('%s: manual', async (_, content) => {
      answers['/trust/cert/get/{uuid}'] = record(content)
      await store.editor.open(webId)
      expect(await store.editor.save({ descr: 'New' })).toBe(true)

      expect(postJson).toHaveBeenCalledExactlyOnceWith(...body('manual'))
    })

    it('refuses to save a request that someone else removed: manual would create it', async () => {
      answers['/trust/cert/get/{uuid}'] = record({ csr: true, key: true })
      await store.editor.open(webId)
      // Gone by the time of the save: the firewall answers [].
      answers['/trust/cert/get/{uuid}'] = []

      expect(await store.editor.save({ descr: 'New' })).toBe(false)
      expect(postJson).not.toHaveBeenCalled()
      expect(rendered(store.editor.saveError)).toBe('The firewall did not save the certificate.')
    })

    it('leaves a vanished certificate to the firewall: import refuses it', async () => {
      await store.editor.open(webId)
      vi.mocked(postJson).mockRejectedValue(refused('Invalid X509 certificate provided'))

      expect(await store.editor.save({ descr: 'New' })).toBe(false)
      expect(rendered(store.editor.saveError)).toBe('Invalid X509 certificate provided')
      expect(postJson).toHaveBeenCalledExactlyOnceWith(...body('import'))
    })

    it('posts a valid purpose for a certificate whose purpose the firewall could not read', async () => {
      const item = record()
      for (const key of Object.keys(item.cert.cert_type)) {
        ;(item.cert.cert_type as Record<string, { selected: number }>)[key]!.selected = 0
      }
      answers['/trust/cert/get/{uuid}'] = item
      await store.editor.open(webId)
      await store.editor.save({ descr: 'New' })

      expect(postJson).toHaveBeenCalledExactlyOnceWith(...body('import', { cert_type: 'usr_cert' }))
    })
  })

  it('puts a validation on its field, and reloads nothing', async () => {
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'cert.descr': 'Please enter a description.' },
    })
    await store.editor.open(webId)
    expect(await store.editor.save({ descr: '' })).toBe(false)
    expect(store.editor.validations).toEqual({ descr: 'Please enter a description.' })
    expect(postSearch).not.toHaveBeenCalled()
  })
})

describe('certificate editor live check', () => {
  it('has the firewall check the description without saving', async () => {
    await store.editor.open(webId)
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'cert.descr': 'A value is required.' },
    })
    expect(await store.editor.verify!({ ...store.editor.detail!.form, descr: '' })).toEqual({
      descr: 'A value is required.',
    })
    expect(postJson).toHaveBeenLastCalledWith(
      '/tensense/model/validate/{module}/{controller}/{path}/{uuid}',
      { cert: { action: 'import', descr: '' } },
      { module: 'trust', controller: 'cert', path: 'cert', uuid: webId }
    )
  })

  it('checks what a save would post, with the purpose of a certificate that has none', async () => {
    const item = record()
    for (const key of Object.keys(item.cert.cert_type)) {
      ;(item.cert.cert_type as Record<string, { selected: number }>)[key]!.selected = 0
    }
    answers['/trust/cert/get/{uuid}'] = item
    await store.editor.open(webId)
    await store.editor.verify!({ ...store.editor.detail!.form, descr: 'New' })
    expect(postJson).toHaveBeenLastCalledWith(
      '/tensense/model/validate/{module}/{controller}/{path}/{uuid}',
      { cert: { action: 'import', descr: 'New', cert_type: 'usr_cert' } },
      { module: 'trust', controller: 'cert', path: 'cert', uuid: webId }
    )
  })
})

describe('certificate creator', () => {
  it.each([[[]], [{}]])('fails to open when the firewall gives %j to start from', async (empty) => {
    answers['/trust/cert/get'] = empty
    await store.creator.open()
    expect(store.creator.detail).toBeNull()
    expect(store.creator.loadError).not.toBeNull()
  })

  it('opens with the four methods that upstream offers for a new record', async () => {
    await store.creator.open()

    expect(getJson).toHaveBeenCalledWith('/trust/cert/get')
    const detail = store.creator.detail!
    expect(detail.options.action!.map(({ value }) => value)).toEqual([
      'internal',
      'external',
      'import',
      'sign_csr',
    ])
    expect(detail.options.cert_type).toHaveLength(4)
    expect(detail.options.private_key_location!.map(({ value }) => value)).toEqual([
      'firewall',
      'local',
    ])
    expect(detail.form).toMatchObject({
      action: 'internal',
      cert_type: 'usr_cert',
      private_key_location: 'firewall',
      key_type: '2048',
      digest: 'sha256',
      caref: '',
      lifetime: '397',
      country: 'NL',
      crt_payload: '',
      csr_payload: '',
      prv_payload: '',
    })
  })

  const filled = async (over: Partial<CertificateNewForm> = {}) => {
    await store.creator.open()
    return { ...store.creator.detail!.form, descr: 'Sample', commonname: 'fw', ...over }
  }

  it('sends the fields of the method, with a long timeout, and reloads the list', async () => {
    const form = await filled()
    expect(await store.creator.save(form)).toBe(true)

    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      '/trust/cert/add',
      expect.objectContaining({
        cert: expect.objectContaining({ action: 'internal', commonname: 'fw' }),
      }),
      undefined,
      SLOW
    )
    expect(postSearch).toHaveBeenCalledTimes(1)
    expect(emit).toHaveBeenCalledExactlyOnceWith('notify', {
      severity: 'success',
      message: rendersAs('Certificate "Sample" created.'),
    })
  })

  it('has the firewall check the fields of the chosen method without saving', async () => {
    const form = await filled()
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'cert.lifetime': ['Invalid integer value.'] },
    })
    expect(await store.creator.verify!({ ...form, lifetime: 'abc' })).toEqual({
      lifetime: 'Invalid integer value.',
    })
    const [path, body, params] = vi.mocked(postJson).mock.lastCall!
    expect(path).toBe('/tensense/model/validate/{module}/{controller}/{path}')
    expect(params).toEqual({ module: 'trust', controller: 'cert', path: 'cert' })
    expect(body).toEqual({
      cert: expect.objectContaining({ action: 'internal', lifetime: 'abc', commonname: 'fw' }),
    })
    // Nothing of an import in the check of an internal certificate.
    expect((body as { cert: object }).cert).not.toHaveProperty('crt_payload')
    expect(postSearch).not.toHaveBeenCalled()
  })

  it('never sends a private key to the check, but does send it with a save', async () => {
    const form = await filled({ action: 'import', crt_payload: 'CERT', prv_payload: KEY })
    vi.mocked(postJson).mockResolvedValue({ result: 'ok' })
    await store.creator.verify!(form)
    expect(JSON.stringify(vi.mocked(postJson).mock.lastCall)).not.toContain('NOT-A-REAL-KEY')
    expect(vi.mocked(postJson).mock.lastCall![1]).toEqual({
      cert: { action: 'import', descr: 'Sample', crt_payload: 'CERT' },
    })

    vi.mocked(postJson).mockResolvedValue({ result: 'saved' })
    await store.creator.save(form)
    expect(JSON.stringify(vi.mocked(postJson).mock.lastCall)).toContain('NOT-A-REAL-KEY')
  })

  describe('the private key that is not kept on the firewall', () => {
    const answered = { result: 'saved', uuid: 'new-id', private_key: KEY }

    it('goes straight to a file, and nowhere else', async () => {
      vi.mocked(postJson).mockResolvedValue({ ...answered })
      const form = await filled({ private_key_location: 'local' })
      expect(await store.creator.save(form)).toBe(true)

      expect(saveText).toHaveBeenCalledExactlyOnceWith(KEY, 'Sample_prv.pem')
      expect(JSON.stringify(emit.mock.calls)).not.toContain('NOT-A-REAL-KEY')
      expect(JSON.stringify(store.creator.detail)).not.toContain('NOT-A-REAL-KEY')
      expect(JSON.stringify(logError.mock.calls)).not.toContain('NOT-A-REAL-KEY')
      expect(emit).toHaveBeenCalledExactlyOnceWith('notify', {
        severity: 'success',
        message: rendersAs('Certificate "Sample" created.'),
      })
    })

    it('tells the user that the certificate exists when the file cannot be saved', async () => {
      vi.mocked(postJson).mockResolvedValue({ ...answered })
      vi.mocked(saveText).mockImplementation(() => {
        throw new Error(`cannot save ${KEY}`)
      })
      const form = await filled({ private_key_location: 'local' })

      // Created: not reported as a failure to create.
      expect(await store.creator.save(form)).toBe(true)
      expect(store.creator.saveError).toBeNull()
      expect(emit).toHaveBeenCalledWith('notify', {
        severity: 'danger',
        message: expect.anything(),
      })
      const danger = notified().find((payload) => payload.severity === 'danger')!
      // Only this sentence: no hint about the connection to the firewall.
      expect(rendered(danger.message)).toBe(
        'The certificate "Sample" was created, but its private key could not be saved to a file. The firewall does not keep that key: remove the certificate and create it again.'
      )
      expect(JSON.stringify(emit.mock.calls)).not.toContain('NOT-A-REAL-KEY')
      expect(emit).toHaveBeenCalledWith('notify', {
        severity: 'success',
        message: rendersAs('Certificate "Sample" created.'),
      })
    })

    it('saves nothing when the firewall did not save the certificate', async () => {
      vi.mocked(postJson).mockResolvedValue({ result: 'failed', validations: {} })
      expect(await store.creator.save(await filled())).toBe(false)
      expect(saveText).not.toHaveBeenCalled()
    })
  })

  it('puts a validation on its field', async () => {
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'cert.descr': 'Please enter a description.' },
    })
    expect(await store.creator.save(await filled({ descr: '' }))).toBe(false)
    expect(store.creator.validations).toEqual({ descr: 'Please enter a description.' })
    expect(postSearch).not.toHaveBeenCalled()
  })

  it('shows the firewall’s own reason when it refuses', async () => {
    vi.mocked(postJson).mockRejectedValue(refused('missing CA key'))
    await store.creator.save(await filled())
    expect(rendered(store.creator.saveError)).toBe('missing CA key')
  })
})

describe('removal', () => {
  it('removes with a long timeout, reloads the list and says so', async () => {
    vi.mocked(postJson).mockResolvedValue({ result: 'deleted' })
    expect(await store.removal.run(webId, 'Web')).toBe(true)

    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      '/trust/cert/del/{uuids}',
      {},
      { uuids: webId },
      SLOW
    )
    expect(postSearch).toHaveBeenCalledTimes(1)
    expect(emit).toHaveBeenCalledWith('notify', {
      severity: 'success',
      message: rendersAs('Certificate "Web" removed.'),
    })
  })

  it('fails when the firewall does not delete', async () => {
    vi.mocked(postJson).mockResolvedValue({ result: 'not found' })
    const detach = store.removal.attach()
    expect(await store.removal.run(webId, 'Web')).toBe(false)
    expect(rendered(store.removal.error)).toBe('Could not remove the certificate "Web".')
    detach()
  })
})

describe('reissue', () => {
  const wire = { action: 'reissue', cert_type: 'server_cert', lifetime: '365', digest: 'sha256' }

  it('posts the explicit values with a long timeout, reloads the list and says so', async () => {
    expect(await store.reissue.run(webId, 'Web', wire)).toBe(true)

    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      '/trust/cert/set/{uuid}',
      { cert: wire },
      { uuid: webId },
      SLOW
    )
    expect(postSearch).toHaveBeenCalledTimes(1)
    expect(emit).toHaveBeenCalledWith('notify', {
      severity: 'success',
      message: rendersAs('Certificate "Web" reissued.'),
    })
  })

  it('shows the firewall’s reason when it refuses', async () => {
    vi.mocked(postJson).mockRejectedValue(refused('missing CA key'))
    const detach = store.reissue.attach()
    expect(await store.reissue.run(webId, 'Web', wire)).toBe(false)
    // As elsewhere, the firewall's own reason stands for the sentence.
    expect(rendered(store.reissue.error)).toBe('missing CA key')
    detach()
  })
})

describe('downloads', () => {
  beforeEach(() => {
    vi.mocked(postJson).mockResolvedValue(structuredClone(fileFixture))
  })

  it.each(['crt', 'csr', 'prv'] as const)('saves the %s as a PEM file', async (type) => {
    expect(await store.download.run(webId, type, 'Web')).toBe(true)
    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      '/trust/cert/generate_file/{uuid}/{type}',
      {},
      { uuid: webId, type }
    )
    expect(saveText).toHaveBeenCalledExactlyOnceWith(
      fileFixture.payload,
      `Web GUI TLS certificate_${type}.pem`
    )
  })

  it('saves a PKCS #12 archive from its base64 payload, with the password when there is one', async () => {
    vi.mocked(postJson).mockResolvedValue({ status: 'ok', descr: 'Web', payload_b64: 'QUJD' })
    expect(await store.download.run(webId, 'pkcs12', 'Web', 'secret')).toBe(true)

    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      '/trust/cert/generate_file/{uuid}/{type}',
      { password: 'secret' },
      { uuid: webId, type: 'pkcs12' }
    )
    expect(saveBase64).toHaveBeenCalledExactlyOnceWith('QUJD', 'Web_cert.p12')
    expect(saveText).not.toHaveBeenCalled()
  })

  it('sends no password when there is none', async () => {
    vi.mocked(postJson).mockResolvedValue({ status: 'ok', descr: 'Web', payload_b64: 'QUJD' })
    await store.download.run(webId, 'pkcs12', 'Web', '')
    expect(postJson).toHaveBeenCalledWith(expect.anything(), {}, expect.anything())
  })

  it('does not keep or log the private key', async () => {
    logError.mockImplementation(() => {})
    vi.mocked(postJson).mockResolvedValue({ status: 'ok', descr: 'Web', payload: KEY })
    await store.download.run(webId, 'prv', 'Web')
    expect(saveText).toHaveBeenCalledWith(KEY, 'Web_prv.pem')
    expect(JSON.stringify(emit.mock.calls)).not.toContain('NOT-A-REAL-KEY')
    expect(JSON.stringify(store.download)).not.toContain('NOT-A-REAL-KEY')
  })

  it('says what the firewall answers when it fails', async () => {
    vi.mocked(postJson).mockResolvedValue({ status: 'failed', error: 'Missing certificate' })
    const detach = store.download.attach()
    expect(await store.download.run(webId, 'crt', 'Web')).toBe(false)
    expect(rendered(store.download.error)).toBe(
      'Could not download the certificate "Web". Missing certificate'
    )
    detach()
  })
})

describe('issuer subject', () => {
  it('asks the firewall about the issuer and fills what it knows', async () => {
    answers['/trust/cert/ca_info/{caref}'] = { country: 'DE', city: 'Berlin', ocsp_uri: 'http://o' }
    expect(await store.issuerSubject('lab')).toEqual({
      country: 'DE',
      city: 'Berlin',
      ocsp_uri: 'http://o',
    })
    expect(getJson).toHaveBeenCalledWith('/trust/cert/ca_info/{caref}', { caref: 'lab' })
  })

  it('fills nothing for no issuer, an unknown one or a failure', async () => {
    expect(await store.issuerSubject('')).toEqual({})
    answers['/trust/cert/ca_info/{caref}'] = []
    expect(await store.issuerSubject('x')).toEqual({})
    vi.mocked(getJson).mockRejectedValue(new Error('down'))
    expect(await store.issuerSubject('x')).toEqual({})
  })
})

describe('what a reissue cannot reproduce', () => {
  const nameOf = (name: string) => {
    const item = record()
    item.cert.name = name
    answers['/trust/cert/get/{uuid}'] = item
  }
  const offered = async () => {
    await store.editor.open(webId)
    return offer()
  }

  it('shows no country when the certificate has one that the firewall does not list, and does not reissue it', async () => {
    // C=UK is not an ISO code: upstream keeps the default NL instead.
    nameOf('/C=UK/ST=Sample/CN=fw01.lab.internal')
    expect(await offered()).toEqual({ available: false, reason: 'no_country' })
  })

  it('keeps the country when the name has the selected one', async () => {
    nameOf('/C=NL/CN=fw01.lab.internal')
    expect(await offered()).toMatchObject({ available: true })
  })

  it.each([
    ['a domain component', '/C=NL/DC=lab/CN=fw01.lab.internal'],
    ['a serial number', '/C=NL/serialNumber=1234/CN=fw01.lab.internal'],
    ['a repeated unit', '/C=NL/OU=a/OU=b/CN=fw01.lab.internal'],
  ])('is not offered when the subject has %s that the firewall would lose', async (_, name) => {
    nameOf(name)
    expect(await offered()).toEqual({ available: false, reason: 'subject' })
  })

  it('is not offered when the stored key is protected by a passphrase, and keeps nothing of it', async () => {
    const item = record()
    ;(item.cert as Record<string, unknown>).prv_payload =
      '-----BEGIN ENCRYPTED PRIVATE KEY-----\nNOT-A-REAL-KEY\n-----END ENCRYPTED PRIVATE KEY-----'
    answers['/trust/cert/get/{uuid}'] = item
    expect(await offered()).toEqual({ available: false, reason: 'encrypted_key' })
    expect(store.editor.detail?.form.has_key).toBe('1')
    expect(JSON.stringify(store.editor.detail)).not.toContain('NOT-A-REAL-KEY')
  })

  it('recognises the older PEM form of an encrypted key', async () => {
    const item = record()
    ;(item.cert as Record<string, unknown>).prv_payload =
      '-----BEGIN RSA PRIVATE KEY-----\nProc-Type: 4,ENCRYPTED\nDEK-Info: AES-128-CBC,00\n\nNOT-A-REAL-KEY\n-----END RSA PRIVATE KEY-----'
    answers['/trust/cert/get/{uuid}'] = item
    expect(await offered()).toEqual({ available: false, reason: 'encrypted_key' })
  })
})

describe('a certificate managed outside the configuration', () => {
  // Its id is a hash, not a uuid (CertificatesField static children, cert.volt:51).
  const outside = 'd41d8cd98f00b204e9800998ecf8427e'

  it('cannot be saved: upstream never writes it', async () => {
    await store.editor.open(outside)

    expect(await store.editor.save({ descr: 'New' })).toBe(false)
    expect(postJson).not.toHaveBeenCalled()
  })

  it('can be saved when its id is a uuid', async () => {
    await store.editor.open(webId)
    expect(await store.editor.save({ descr: 'New' })).toBe(true)
  })
})
