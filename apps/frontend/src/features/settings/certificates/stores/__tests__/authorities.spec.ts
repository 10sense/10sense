import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError, type AxiosResponse } from 'axios'
import { getJson, postJson, postSearch } from '@/lib/api'
import { bus } from '@/lib/bus'
import { saveText } from '@/lib/download'
import { rendered, rendersAs } from '@/tests/messages'
import blankFixture from '@/tests/fixtures/settings/trust-ca-get.json'
import caInfoFixture from '@/tests/fixtures/settings/trust-ca-ca_info.json'
import existingFixture from '@/tests/fixtures/settings/trust-ca-get-existing.handmade.json'
import dumpFixture from '@/tests/fixtures/settings/trust-ca-raw_dump.handmade.json'
import fileFixture from '@/tests/fixtures/settings/trust-ca-generate_file.handmade.json'
import searchFixture from '@/tests/fixtures/settings/trust-ca-search.handmade.json'
import {
  AuthorityItemSchema,
  AuthoritySearchSchema,
} from '@shared/zod/settings/certificates/authorities.dto'
import { useAuthoritiesStore, wireOf, type AuthorityNewForm } from '../authorities'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
// Saving a file needs a browser.
vi.mock('@/lib/download', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/download')>()),
  saveText: vi.fn(),
}))

const emit = vi.spyOn(bus, 'emit')
const logError = vi.spyOn(console, 'error')

const labId = searchFixture.rows[0]!.uuid
/** Not a key: a text to look for. */
const KEY = '-----BEGIN PRIVATE KEY-----\nNOT-A-REAL-KEY\n-----END PRIVATE KEY-----'

const forbidden = () =>
  new AxiosError('403', '403', undefined, undefined, { status: 403, data: {} } as AxiosResponse)

/** The answer of a UserException: not a 2xx. */
const refused = (errorMessage: string) =>
  new AxiosError('500', '500', undefined, undefined, {
    status: 500,
    data: { errorMessage },
  } as AxiosResponse)

/** The record of the firewall, with a private key in clear as it sends it. */
const withKey = () => ({
  ca: { ...existingFixture.ca, prv: 'BASE64-KEY', prv_payload: KEY },
})

let store: ReturnType<typeof useAuthoritiesStore>
let answers: Record<string, unknown>

beforeEach(() => {
  setActivePinia(createPinia())
  emit.mockClear()
  logError.mockReset()
  vi.mocked(saveText).mockReset()
  answers = {
    '/trust/ca/get': blankFixture,
    '/trust/ca/get/{uuid}': existingFixture,
    '/trust/ca/raw_dump/{uuid}': dumpFixture,
    '/trust/ca/ca_info/{caref}': caInfoFixture,
  }
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => structuredClone(answers[path]))
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'saved' })
  vi.mocked(postSearch).mockReset().mockResolvedValue(searchFixture)
  store = useAuthoritiesStore()
})
afterEach(() => logError.mockReset())

describe('the schemas of authorities', () => {
  it('parse the captured blank record', () => {
    const { ca } = AuthorityItemSchema.parse(blankFixture)
    expect(ca).toMatchObject({ lifetime: '825', has_key: false })
    expect(Object.keys(ca.country ?? {})).toHaveLength(249)
  })

  it('parse a search answer', () => {
    expect(AuthoritySearchSchema.parse(searchFixture).rows).toHaveLength(3)
  })

  it('leave the private key out of what they return', () => {
    const { ca } = AuthorityItemSchema.parse(withKey())
    expect(ca.has_key).toBe(true)
    expect(JSON.stringify(ca)).not.toContain('NOT-A-REAL-KEY')
    expect(JSON.stringify(ca)).not.toContain('BASE64-KEY')
    expect(ca).not.toHaveProperty('prv_payload')
    expect(ca).not.toHaveProperty('prv')
  })
})

describe('authorities list', () => {
  it('loads every row and says who issued it', async () => {
    await store.list.load()

    expect(postSearch).toHaveBeenCalledExactlyOnceWith('/trust/ca/search')
    expect(store.list.rows).toEqual([
      {
        id: labId,
        refid: '6b17224b09bf4',
        name: 'Lab CA',
        issuer: { kind: 'self_signed' },
        validTo: 2051222400,
        hasKey: false,
      },
      {
        id: searchFixture.rows[1]!.uuid,
        refid: '6b17225f884d9',
        name: 'Lab intermediate',
        issuer: { kind: 'authority', name: 'Lab CA' },
        validTo: 1893456000,
        hasKey: false,
      },
      // Its issuer is not among the authorities, and the firewall gave no dates.
      {
        id: searchFixture.rows[2]!.uuid,
        refid: '6b1722a0c3d51',
        name: 'Partner CA',
        issuer: { kind: 'unknown' },
        validTo: null,
        hasKey: false,
      },
    ])
  })

  it.each([['prv'], ['prv_payload']])(
    'knows that a row has a key when it carries %s',
    async (name) => {
      vi.mocked(postSearch).mockResolvedValue({
        rows: [{ ...searchFixture.rows[0], [name]: 'BASE64-KEY' }, searchFixture.rows[1]],
      })
      await store.list.load()
      expect(store.list.rows.map(({ hasKey }) => hasKey)).toEqual([true, false])
    }
  )

  it('does not fail a row whose key is null', async () => {
    vi.mocked(postSearch).mockResolvedValue({
      rows: [{ ...searchFixture.rows[0], prv: null, prv_payload: null }],
    })
    await store.list.load()
    expect(store.list.error).toBeNull()
    expect(store.list.rows[0]?.hasKey).toBe(false)
  })

  it('does not keep the private key that a row carries', async () => {
    vi.mocked(postSearch).mockResolvedValue({
      rows: [{ ...searchFixture.rows[0], prv: 'BASE64-KEY', prv_payload: KEY }],
    })
    await store.list.load()
    expect(JSON.stringify(store.list.rows)).not.toContain('NOT-A-REAL-KEY')
    expect(JSON.stringify(store.list.rows)).not.toContain('BASE64-KEY')
  })

  it.each([
    [new Error('down'), 'Could not load the authorities. Check the connection to the firewall.'],
    [
      forbidden(),
      'Could not load the authorities. The API key lacks the privilege for this action.',
    ],
  ])('says why it could not load, and stops loading: %s', async (error, message) => {
    vi.mocked(postSearch).mockRejectedValue(error)
    await store.list.load()
    expect(rendered(store.list.error)).toBe(message)
    expect(store.list.loading).toBe(false)
  })
})

describe('authority editor', () => {
  it('opens an authority: its details, its certificate and what openssl says of it', async () => {
    await store.editor.open(labId)

    expect(getJson).toHaveBeenCalledWith('/trust/ca/get/{uuid}', { uuid: labId })
    expect(getJson).toHaveBeenCalledWith('/trust/ca/raw_dump/{uuid}', { uuid: labId })
    expect(store.editor.detail?.id).toBe(labId)
    expect(store.editor.detail?.form).toEqual({
      descr: 'Lab CA',
      serial: '2',
      caref: '',
      key_type: '2048',
      digest: 'sha256',
      country: 'NL',
      state: 'Sample',
      city: 'Sample',
      organization: 'Example',
      organizationalunit: '',
      email: '',
      commonname: 'Lab CA',
      ocsp_uri: '',
      name: '/C=NL/ST=Sample/L=Sample/O=Example/CN=Lab CA',
      crt_payload: existingFixture.ca.crt_payload,
      refcount: '1',
      valid_from: '1735689600',
      valid_to: '2051222400',
      has_key: '',
      info: dumpFixture.stdout,
    })
    // The labels are the firewall's.
    expect(store.editor.detail?.options.key_type).toContainEqual({
      value: '2048',
      label: 'RSA-2048',
    })
  })

  it('knows that a key is stored without keeping it', async () => {
    answers['/trust/ca/get/{uuid}'] = withKey()
    await store.editor.open(labId)

    expect(store.editor.detail?.form.has_key).toBe('1')
    const kept = JSON.stringify(store.editor.detail)
    expect(kept).not.toContain('NOT-A-REAL-KEY')
    expect(kept).not.toContain('BASE64-KEY')
  })

  it('does not log the key when the answer is not as expected', async () => {
    logError.mockImplementation(() => {})
    answers['/trust/ca/get/{uuid}'] = { ca: { descr: 7, prv_payload: KEY } }
    await store.editor.open(labId)

    expect(rendered(store.editor.loadError)).toBe(
      'Could not load the authority. The firewall sent an unexpected answer.'
    )
    expect(JSON.stringify(logError.mock.calls)).not.toContain('NOT-A-REAL-KEY')
  })

  it.each([
    ['nothing to dump', []],
    ['an empty dump', { stdout: '' }],
  ])('has no certificate info when there is %s', async (_, dump) => {
    answers['/trust/ca/raw_dump/{uuid}'] = dump
    await store.editor.open(labId)
    expect(store.editor.detail?.form.info).toBe('')
  })

  it('opens without the info when asking for it fails', async () => {
    vi.mocked(getJson).mockImplementation(async (path) => {
      if (path === '/trust/ca/raw_dump/{uuid}') throw new Error('down')
      return structuredClone(answers[path])
    })
    await store.editor.open(labId)
    expect(store.editor.loadError).toBeNull()
    expect(store.editor.detail?.form).toMatchObject({ descr: 'Lab CA', info: '' })
  })

  it('says why an authority could not be loaded', async () => {
    vi.mocked(getJson).mockRejectedValue(forbidden())
    await store.editor.open(labId)
    expect(rendered(store.editor.loadError)).toBe(
      'Could not load the authority. The API key lacks the privilege for this action.'
    )
  })

  it('saves the description and the serial, and no other field, then reloads the list', async () => {
    await store.editor.open(labId)
    expect(await store.editor.save({ descr: 'Lab root', serial: '5' })).toBe(true)

    // `set` creates what it does not know, as an internal authority, unless told that this one exists.
    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      '/trust/ca/set/{uuid}',
      { ca: { action: 'existing', descr: 'Lab root', serial: '5' } },
      { uuid: labId },
      { timeout: 120_000 }
    )
    expect(postSearch).toHaveBeenCalledTimes(1)
    // Nothing is left to apply.
    expect(emit).toHaveBeenCalledExactlyOnceWith('notify', {
      severity: 'success',
      message: rendersAs('Authority "Lab root" saved.'),
    })
  })

  it('leaves the serial alone when it was not changed', async () => {
    await store.editor.open(labId)
    await store.editor.save({ descr: 'Lab root', serial: '2' })
    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      '/trust/ca/set/{uuid}',
      { ca: { action: 'existing', descr: 'Lab root' } },
      { uuid: labId },
      { timeout: 120_000 }
    )
  })

  it('has the firewall check the description and the serial without saving', async () => {
    await store.editor.open(labId)
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'ca.serial': ['Invalid integer value.'] },
    })
    const form = store.editor.detail!.form
    expect(await store.editor.verify!({ ...form, serial: 'abc' })).toEqual({
      serial: 'Invalid integer value.',
    })
    expect(postJson).toHaveBeenLastCalledWith(
      '/tensense/model/validate/{module}/{controller}/{path}/{uuid}',
      { ca: { action: 'existing', descr: 'Lab CA', serial: 'abc' } },
      { module: 'trust', controller: 'ca', path: 'ca', uuid: labId }
    )
  })

  it('puts a validation on its field', async () => {
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'ca.serial': 'Please enter a valid number.' },
    })
    await store.editor.open(labId)

    expect(await store.editor.save({ descr: 'Lab CA', serial: 'x' })).toBe(false)
    expect(store.editor.validations).toEqual({ serial: 'Please enter a valid number.' })
    expect(postSearch).not.toHaveBeenCalled()
  })

  it('shows the firewall’s own reason when it refuses the certificate', async () => {
    vi.mocked(postJson).mockRejectedValue(refused('Invalid X509 certificate provided'))
    await store.editor.open(labId)
    await store.editor.save({ descr: 'Lab CA', serial: '' })
    expect(rendered(store.editor.saveError)).toBe('Invalid X509 certificate provided')
  })
})

describe('authority creator', () => {
  it.each([[[]], [{}]])('fails to open when the firewall gives %j to start from', async (empty) => {
    answers['/trust/ca/get'] = empty
    await store.creator.open()
    expect(store.creator.detail).toBeNull()
    expect(store.creator.loadError).not.toBeNull()
  })

  it('opens with the options and the defaults of the firewall', async () => {
    await store.creator.open()

    expect(getJson).toHaveBeenCalledWith('/trust/ca/get')
    const detail = store.creator.detail!
    expect(detail.id).toBeNull()
    // The firewall's labels, in the order of the drawer.
    expect(detail.options.action).toEqual([
      { value: 'internal', label: 'Create an internal Certificate Authority' },
      { value: 'existing', label: 'Import an existing Certificate Authority' },
      { value: 'ocsp', label: 'Create an OCSP signing certificate' },
    ])
    expect(detail.options.caref!.map(({ value }) => value)).toEqual([
      '',
      '6b17224b09bf4',
      '6b17225f884d9',
    ])
    expect(detail.options.caref![0]!.label).toBe('self-signed')
    expect(detail.options.key_type).toHaveLength(10)
    expect(detail.options.digest).toHaveLength(5)
    expect(detail.options.country!.length).toBeGreaterThan(200)
    expect(detail.form).toEqual({
      action: 'internal',
      descr: '',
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
      commonname: '',
      ocsp_uri: '',
      crt_payload: '',
      prv_payload: '',
    })
  })

  const filled = (): AuthorityNewForm => ({
    action: 'internal',
    descr: 'Sub CA',
    key_type: 'secp384r1',
    digest: 'sha384',
    caref: '6b17224b09bf4',
    lifetime: '365',
    country: 'DE',
    state: 'Berlin',
    city: 'Berlin',
    organization: 'Example',
    organizationalunit: 'IT',
    email: 'ca@example.org',
    commonname: 'Sub CA',
    ocsp_uri: 'http://ocsp.example.org',
    crt_payload: 'CERT',
    prv_payload: KEY,
  })

  it('sends the fields of an internal authority', () => {
    expect(wireOf(filled())).toEqual({
      action: 'internal',
      descr: 'Sub CA',
      key_type: 'secp384r1',
      digest: 'sha384',
      caref: '6b17224b09bf4',
      lifetime: '365',
      country: 'DE',
      state: 'Berlin',
      city: 'Berlin',
      organization: 'Example',
      organizationalunit: 'IT',
      email: 'ca@example.org',
      commonname: 'Sub CA',
      ocsp_uri: 'http://ocsp.example.org',
    })
  })

  it('sends the fields of an OCSP signing certificate: those of an internal one, without the OCSP address', () => {
    const wire = wireOf({ ...filled(), action: 'ocsp' })
    expect(wire).toMatchObject({ action: 'ocsp', key_type: 'secp384r1', commonname: 'Sub CA' })
    expect(wire).not.toHaveProperty('ocsp_uri')
    expect(Object.keys(wire)).toHaveLength(13)
  })

  it('sends the certificate and the key of an import, and nothing of the subject', () => {
    expect(wireOf({ ...filled(), action: 'existing' })).toEqual({
      action: 'existing',
      descr: 'Sub CA',
      crt_payload: 'CERT',
      prv_payload: KEY,
    })
  })

  it('has the firewall check the fields of the chosen method without saving', async () => {
    await store.creator.open()
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'ca.country': 'Option [] not in list.' },
    })
    expect(await store.creator.verify!({ ...filled(), country: '' })).toEqual({
      country: 'Option [] not in list.',
    })
    const [path, body, params] = vi.mocked(postJson).mock.lastCall!
    expect(path).toBe('/tensense/model/validate/{module}/{controller}/{path}')
    expect(params).toEqual({ module: 'trust', controller: 'ca', path: 'ca' })
    expect(body).toEqual({ ca: expect.objectContaining({ action: 'internal', country: '' }) })
    // Nothing of an import in the check of an internal authority.
    expect((body as { ca: object }).ca).not.toHaveProperty('crt_payload')
  })

  it('never sends a private key to the check, but does send it with a save', async () => {
    await store.creator.open()
    const form = { ...filled(), action: 'existing' }
    vi.mocked(postJson).mockResolvedValue({ result: 'ok' })
    await store.creator.verify!(form)
    expect(JSON.stringify(vi.mocked(postJson).mock.lastCall)).not.toContain('NOT-A-REAL-KEY')
    expect(vi.mocked(postJson).mock.lastCall![1]).toEqual({
      ca: { action: 'existing', descr: 'Sub CA', crt_payload: 'CERT' },
    })

    vi.mocked(postJson).mockResolvedValue({ result: 'saved' })
    await store.creator.save(form)
    expect(JSON.stringify(vi.mocked(postJson).mock.lastCall)).toContain('NOT-A-REAL-KEY')
  })

  it('creates an authority, reloads the list and says so', async () => {
    vi.mocked(postJson).mockResolvedValue({ result: 'saved', uuid: 'new-uuid' })
    await store.creator.open()
    expect(await store.creator.save(filled())).toBe(true)

    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      '/trust/ca/add',
      { ca: wireOf(filled()) },
      undefined,
      { timeout: 120_000 }
    )
    expect(postSearch).toHaveBeenCalledTimes(1)
    expect(emit).toHaveBeenCalledExactlyOnceWith('notify', {
      severity: 'success',
      message: rendersAs('Authority "Sub CA" created.'),
    })
  })

  it('keeps the private key of an import out of its state, saved or not', async () => {
    await store.creator.open()
    const form = { ...filled(), action: 'existing' as const }
    await store.creator.save(form)
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'ca.crt_payload': 'No.' },
    })
    await store.creator.save(form)

    expect(JSON.stringify([store.creator, store.list])).not.toContain('NOT-A-REAL-KEY')
    expect(
      emit.mock.calls
        .flat()
        .map((call) => JSON.stringify(call))
        .join()
    ).not.toContain('NOT-A-REAL-KEY')
    expect(logError).not.toHaveBeenCalled()
  })

  it('puts validations on their fields', async () => {
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'ca.descr': 'Description is required.', 'ca.lifetime': 'Not a number.' },
    })
    await store.creator.open()
    expect(await store.creator.save(filled())).toBe(false)
    expect(store.creator.validations).toEqual({
      descr: 'Description is required.',
      lifetime: 'Not a number.',
    })
  })

  it('shows what the firewall says of a certificate it cannot use', async () => {
    vi.mocked(postJson).mockRejectedValue(
      refused('Only a single certificate is allowed (found 0 sections)')
    )
    await store.creator.open()
    await store.creator.save({ ...filled(), action: 'existing' })
    expect(rendered(store.creator.saveError)).toBe(
      'Only a single certificate is allowed (found 0 sections)'
    )
  })
})

describe('authority removal', () => {
  it('removes it, reloads the list and says so', async () => {
    vi.mocked(postJson).mockResolvedValue({ result: 'deleted' })
    store.removal.attach()
    expect(await store.removal.run(labId, 'Lab CA')).toBe(true)

    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      '/trust/ca/del/{uuids}',
      {},
      { uuids: labId },
      { timeout: 120_000 }
    )
    expect(postSearch).toHaveBeenCalledTimes(1)
    expect(emit).toHaveBeenCalledExactlyOnceWith('notify', {
      severity: 'success',
      message: rendersAs('Authority "Lab CA" removed.'),
    })
  })

  it('shows the reason when the authority is in use', async () => {
    vi.mocked(postJson).mockRejectedValue(refused('Item ca {Lab CA} in use by: cert Web GUI'))
    store.removal.attach()
    expect(await store.removal.run(labId, 'Lab CA')).toBe(false)

    expect(rendered(store.removal.error)).toBe('Item ca {Lab CA} in use by: cert Web GUI')
    expect(postSearch).not.toHaveBeenCalled()
  })

  it('says so when the firewall refuses without a reason', async () => {
    vi.mocked(postJson).mockResolvedValue({ result: 'not found' })
    store.removal.attach()
    expect(await store.removal.run(labId, 'Lab CA')).toBe(false)
    expect(rendered(store.removal.error)).toBe('Could not remove the authority "Lab CA".')
  })
})

describe('authority downloads', () => {
  beforeEach(() => store.download.attach())

  it('saves the certificate as <description>_crt.pem', async () => {
    vi.mocked(postJson).mockResolvedValue(fileFixture)
    expect(await store.download.run(labId, 'crt', 'Lab CA')).toBe(true)

    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      '/trust/ca/generate_file/{uuid}/{type}',
      {},
      { uuid: labId, type: 'crt' }
    )
    expect(saveText).toHaveBeenCalledExactlyOnceWith(fileFixture.payload, 'Lab CA_crt.pem')
  })

  it('saves the private key straight to a file and keeps nothing of it', async () => {
    vi.mocked(postJson).mockResolvedValue({ status: 'ok', descr: 'Lab CA', payload: KEY })
    expect(await store.download.run(labId, 'prv', 'Lab CA')).toBe(true)

    expect(saveText).toHaveBeenCalledExactlyOnceWith(KEY, 'Lab CA_prv.pem')
    expect(JSON.stringify(store.download)).not.toContain('NOT-A-REAL-KEY')
    expect(emit.mock.calls.map((call) => JSON.stringify(call)).join()).not.toContain(
      'NOT-A-REAL-KEY'
    )
  })

  it('names the file after the authority when the answer has no description', async () => {
    vi.mocked(postJson).mockResolvedValue({ status: 'ok', payload: 'CERT' })
    await store.download.run(labId, 'crt', 'Lab CA')
    expect(saveText).toHaveBeenCalledWith('CERT', 'Lab CA_crt.pem')
  })

  it('shows the reason the firewall gives', async () => {
    vi.mocked(postJson).mockResolvedValue({ status: 'failed', error: 'Missing certificate' })
    expect(await store.download.run(labId, 'crt', 'Lab CA')).toBe(false)
    expect(rendered(store.download.error)).toBe(
      'Could not download the certificate of "Lab CA". Missing certificate'
    )
    expect(saveText).not.toHaveBeenCalled()
  })

  it('does not save an empty private key', async () => {
    vi.mocked(postJson).mockResolvedValue({ status: 'ok', descr: 'Lab CA', payload: '' })
    // The real saveText refuses it.
    const { saveText: real } =
      await vi.importActual<typeof import('@/lib/download')>('@/lib/download')
    vi.mocked(saveText).mockImplementation(real)

    expect(await store.download.run(labId, 'prv', 'Lab CA')).toBe(false)
    expect(rendered(store.download.error)).toBe(
      'Could not download the private key of "Lab CA". The firewall returned nothing to download.'
    )
  })
})

describe('issuer subject', () => {
  const subject = {
    commonname: 'Lab CA',
    country: 'DE',
    state: 'Berlin',
    city: 'Berlin',
    organization: 'Example',
    email: 'ca@example.org',
    ocsp_uri: 'http://ocsp.example.org',
  }

  it('gives what an issuer fills in, and not its name', async () => {
    answers['/trust/ca/ca_info/{caref}'] = { ...caInfoFixture, ...subject }
    expect(await store.issuerSubject('6b17224b09bf4')).toEqual({
      country: 'DE',
      state: 'Berlin',
      city: 'Berlin',
      organization: 'Example',
      email: 'ca@example.org',
      ocsp_uri: 'http://ocsp.example.org',
    })
    expect(getJson).toHaveBeenCalledWith('/trust/ca/ca_info/{caref}', {
      caref: '6b17224b09bf4',
    })
  })

  it('gives nothing for a captured answer that has none of those fields', async () => {
    expect(await store.issuerSubject('6b17224b09bf4')).toEqual({})
  })

  it('asks nothing for self-signed', async () => {
    expect(await store.issuerSubject('')).toEqual({})
    expect(getJson).not.toHaveBeenCalled()
  })

  it.each([
    ['an authority it does not know', []],
    ['an answer that is not one', 'nope'],
  ])('gives nothing for %s', async (_, answer) => {
    answers['/trust/ca/ca_info/{caref}'] = answer
    logError.mockImplementation(() => {})
    expect(await store.issuerSubject('x')).toEqual({})
  })

  it('gives nothing when the firewall cannot be asked', async () => {
    vi.mocked(getJson).mockRejectedValue(new Error('down'))
    expect(await store.issuerSubject('x')).toEqual({})
  })
})
