import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError, type AxiosResponse } from 'axios'
import { getJson, postJson, postSearch } from '@/lib/api'
import { bus } from '@/lib/bus'
import { saveText } from '@/lib/download'
import { rendered } from '@/tests/messages'
import blankFixture from '@/tests/fixtures/settings/trust-crl-get.json'
import dumpFixture from '@/tests/fixtures/settings/trust-crl-raw_dump-list.handmade.json'
import getFixture from '@/tests/fixtures/settings/trust-crl-get-list.handmade.json'
import ocspFixture from '@/tests/fixtures/settings/trust-crl-get_ocsp_info_data-list.handmade.json'
import emptyOcspFixture from '@/tests/fixtures/settings/trust-crl-get_ocsp_info_data.json'
import authoritySearch from '@/tests/fixtures/settings/trust-ca-search.handmade.json'
import searchFixture from '@/tests/fixtures/settings/trust-crl-search.json'
import listedSearchFixture from '@/tests/fixtures/settings/trust-crl-search.handmade.json'
import { CrlItemSchema, CrlSearchSchema } from '@shared/zod/settings/certificates/revocation.dto'
import { useAuthoritiesStore } from '../certificates/authorities'
import { useRevocationStore, wireOf, type RevocationDetail } from '../certificates/revocation'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
// Saving a file needs a browser.
vi.mock('@/lib/download', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/download')>()),
  saveText: vi.fn(),
}))

const emit = vi.spyOn(bus, 'emit')

const LAB = '6b17224b09bf4'
const [WEB, VPN, SPARE] = Object.keys(getFixture.crl.revoked_reason_0)

/** The firewall's answer for an authority whose certificates are revoked as given: id to code. */
function listAnswer(revoked: Record<string, string>, overrides: Record<string, unknown> = {}) {
  const crl = structuredClone(getFixture.crl) as Record<string, unknown>
  for (let code = 0; code < 7; code++) {
    const list = crl[`revoked_reason_${code}`] as Record<string, { selected: string }>
    for (const id of Object.keys(list))
      list[id]!.selected = revoked[id] === String(code) ? '1' : '0'
  }
  return { crl: { ...crl, ...overrides } }
}

const refused = (errorMessage: string) =>
  new AxiosError('500', '500', undefined, undefined, {
    status: 500,
    data: { errorMessage },
  } as AxiosResponse)

let store: ReturnType<typeof useRevocationStore>
let answers: Record<string, unknown>
let searchAnswer: unknown

beforeEach(() => {
  setActivePinia(createPinia())
  emit.mockClear()
  vi.mocked(saveText).mockReset()
  searchAnswer = listedSearchFixture
  answers = {
    '/trust/crl/get/{caref}': getFixture,
    '/trust/crl/raw_dump/{caref}': dumpFixture,
    '/trust/crl/get_ocsp_info_data/{caref}': ocspFixture,
  }
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) =>
      path === '/trust/crl/search' ? structuredClone(searchAnswer) : structuredClone(answers[path])
    )
  vi.mocked(postJson).mockReset().mockResolvedValue({ status: 'saved' })
  vi.mocked(postSearch).mockReset().mockResolvedValue(authoritySearch)
  store = useRevocationStore()
})

/** The requests for `path`, by authority. */
const requested = (path: string) =>
  vi
    .mocked(getJson)
    .mock.calls.filter(([called]) => called === path)
    .map(([, params]) => params?.caref)

describe('the schemas of revocation lists', () => {
  it('parse the captured search and the captured list of an authority without certificates', () => {
    expect(CrlSearchSchema.parse(searchFixture).rows).toHaveLength(2)
    const { crl } = CrlItemSchema.parse(blankFixture)
    expect(crl?.revoked_reason_3).toEqual({})
  })

  it('read the list of an authority with certificates, whose options are marked with strings', () => {
    const { crl } = CrlItemSchema.parse(getFixture)
    expect(crl?.revoked_reason_4?.[VPN!]).toMatchObject({ selected: '1' })
  })

  it('accept the answer for an authority that is not known', () => {
    expect(CrlItemSchema.parse({ caref: '', descr: '' }).crl).toBeUndefined()
  })
})

describe('revocation list', () => {
  it('shows every authority, and which have a list and a key, before any count is known', async () => {
    await store.list.load()

    expect(store.list.rows).toEqual([
      { id: LAB, name: 'froggleca', hasList: true, hasKey: false },
      { id: '6b17225f884d9', name: 'infraca', hasList: false, hasKey: false },
    ])
    expect(store.counts.byId[LAB]).toEqual({ state: 'loading' })
  })

  it('takes whether an authority has a key from the authorities store, and reads its list once', async () => {
    vi.mocked(postSearch).mockResolvedValue({
      rows: [{ ...authoritySearch.rows[0], refid: LAB, prv: 'BASE64-KEY' }],
    })
    await store.list.load()

    expect(postSearch).toHaveBeenCalledExactlyOnceWith('/trust/ca/search')
    expect(store.list.rows[0]).toMatchObject({ id: LAB, hasKey: true })
    // Nothing of the key is kept.
    expect(JSON.stringify(store.list.rows)).not.toContain('BASE64-KEY')
  })

  it('does not know of a key for an authority without a row of its own', async () => {
    vi.mocked(postSearch).mockResolvedValue({ rows: [] })
    await store.list.load()
    expect(store.list.rows.map(({ hasKey }) => hasKey)).toEqual([undefined, undefined])
  })

  it.each([
    ['the search fails', 'search'],
    ['the authorities fail', 'authorities'],
  ])('says that it could not load when %s', async (_, failing) => {
    if (failing === 'search') {
      vi.mocked(getJson).mockImplementation(async () => Promise.reject(new Error('down')))
    } else {
      vi.mocked(postSearch).mockRejectedValue(new Error('down'))
    }
    await store.list.load()
    expect(rendered(store.list.error)).toBe(
      'Could not load the revocation lists. Check the connection to the firewall.'
    )
    expect(store.list.loading).toBe(false)
  })
})

describe('revoked counts', () => {
  it('count the certificates that have a reason, one request per authority with a list', async () => {
    answers['/trust/crl/get/{caref}'] = listAnswer({ [WEB!]: '1', [VPN!]: '4' })
    await store.list.load()
    await flushPromises()

    expect(requested('/trust/crl/get/{caref}')).toEqual([LAB])
    expect(store.counts.byId[LAB]).toEqual({ state: 'done', count: 2 })
    // No list, no count.
    expect(store.counts.byId['6b17225f884d9']).toBeUndefined()
  })

  it('leave the table intact when a count cannot be loaded', async () => {
    vi.mocked(getJson).mockImplementation(async (path) => {
      if (path === '/trust/crl/search') return structuredClone(searchAnswer)
      throw new Error('down')
    })
    await store.list.load()
    await flushPromises()

    expect(store.list.error).toBeNull()
    expect(store.list.rows).toHaveLength(2)
    expect(store.counts.byId[LAB]).toEqual({ state: 'failed' })
  })

  it('are not asked for again for an authority that is counted, when the list reloads', async () => {
    await store.list.load()
    await flushPromises()
    await store.list.load()
    await flushPromises()
    expect(requested('/trust/crl/get/{caref}')).toEqual([LAB])
  })

  it('are limited to three requests at a time', async () => {
    const rows = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ refid: id, descr: id, crl_descr: id }))
    searchAnswer = { rows }
    const open: (() => void)[] = []
    vi.mocked(getJson).mockImplementation((path) => {
      if (path === '/trust/crl/search') return Promise.resolve(structuredClone(searchAnswer))
      return new Promise((resolve) => open.push(() => resolve(structuredClone(listAnswer({})))))
    })
    await store.list.load()
    expect(open).toHaveLength(3)
    open[0]!()
    await flushPromises()
    expect(open).toHaveLength(4)
  })
})

describe('revocation list editor', () => {
  it('opens a list: one reason per certificate, and what openssl says of the list', async () => {
    await store.editor.open(LAB)

    expect(getJson).toHaveBeenCalledWith('/trust/crl/get/{caref}', { caref: LAB })
    expect(store.editor.detail).toEqual({
      id: LAB,
      form: {
        method: 'internal',
        descr: 'Lab CA revocation list',
        serial: '3',
        lifetime: '9999',
        text: getFixture.crl.text,
        reasons: { [WEB!]: '', [VPN!]: '4', [SPARE!]: '' },
      },
      certificates: [
        { id: WEB, name: 'Web GUI TLS certificate' },
        { id: VPN, name: 'Retired VPN client (sample)' },
        { id: SPARE, name: 'Spare client (sample)' },
      ],
      methods: [
        { value: 'internal', label: 'Internal' },
        { value: 'existing', label: 'Import existing' },
      ],
      hasList: true,
      info: dumpFixture.stdout,
    })
  })

  it('opens an authority without a list, as the captured blank answer has it', async () => {
    answers['/trust/crl/get/{caref}'] = blankFixture
    await store.editor.open(LAB)

    expect(store.editor.detail).toMatchObject({
      hasList: false,
      info: null,
      form: { descr: '', serial: '0', lifetime: '9999', reasons: {} },
    })
    // There is nothing to dump or to compare.
    expect(requested('/trust/crl/raw_dump/{caref}')).toEqual([])
  })

  it('names a certificate by its identifier when it has no description', async () => {
    const answer = listAnswer({})
    for (let code = 0; code < 7; code++) {
      ;(answer.crl as Record<string, Record<string, { value: string }>>)[`revoked_reason_${code}`]![
        WEB!
      ]!.value = ''
    }
    answers['/trust/crl/get/{caref}'] = answer
    await store.editor.open(LAB)
    expect(store.editor.detail?.certificates[0]).toEqual({ id: WEB, name: WEB })
  })

  it('does not open an authority that the firewall does not know', async () => {
    answers['/trust/crl/get/{caref}'] = { caref: '', descr: '' }
    await store.editor.open('nope')
    expect(rendered(store.editor.loadError)).toContain('Could not load the revocation list.')
    expect(store.editor.detail).toBeNull()
  })

  it('opens without info when the dump fails or has nothing', async () => {
    answers['/trust/crl/raw_dump/{caref}'] = []
    await store.editor.open(LAB)
    expect(store.editor.detail?.info).toBeNull()
  })
})

describe('what a save sends', () => {
  const detailOf = async (): Promise<RevocationDetail> => {
    await store.editor.open(LAB)
    return store.editor.detail!
  }

  it('leaves the revoked certificates as they are when nothing changed', async () => {
    const detail = await detailOf()
    expect(wireOf(detail, detail.form)).toEqual({
      crlmethod: 'internal',
      descr: 'Lab CA revocation list',
      lifetime: '9999',
      revoked_reason_0: '',
      revoked_reason_1: '',
      revoked_reason_2: '',
      revoked_reason_3: '',
      revoked_reason_4: VPN,
      revoked_reason_5: '',
      revoked_reason_6: '',
    })
  })

  it('writes back every reason a list holds: what is read is what is sent, whatever the reasons', async () => {
    const revoked = Object.fromEntries(
      [0, 1, 2, 3, 4, 5, 6].map((code, index) => [`cert${index}`, String(code)])
    )
    const list = Object.fromEntries(Object.keys(revoked).map((id) => [id, { value: id }]))
    const crl = { ...listAnswer({}).crl } as Record<string, unknown>
    for (let code = 0; code < 7; code++) {
      crl[`revoked_reason_${code}`] = Object.fromEntries(
        Object.entries(list).map(([id, { value }]) => [
          id,
          { value, selected: revoked[id] === String(code) ? '1' : '0' },
        ])
      )
    }
    answers['/trust/crl/get/{caref}'] = { crl }
    const detail = await detailOf()
    const wire = wireOf(detail, detail.form) as Record<string, string>

    expect([0, 1, 2, 3, 4, 5, 6].map((code) => wire[`revoked_reason_${code}`])).toEqual([
      'cert0',
      'cert1',
      'cert2',
      'cert3',
      'cert4',
      'cert5',
      'cert6',
    ])
  })

  it('sends a changed reason, and the certificate that is no longer revoked in no list', async () => {
    const detail = await detailOf()
    const form = {
      ...detail.form,
      reasons: { ...detail.form.reasons, [WEB!]: '1' as const, [VPN!]: '' as const },
    }
    expect(wireOf(detail, form)).toMatchObject({
      revoked_reason_1: WEB,
      revoked_reason_4: '',
    })
  })

  it('sends the serial only when it was changed', async () => {
    const detail = await detailOf()
    expect(wireOf(detail, detail.form)).not.toHaveProperty('serial')
    expect(wireOf(detail, { ...detail.form, serial: '9' })).toHaveProperty('serial', '9')
  })

  it('sends an imported list as text and the lifetime it had, and no reasons', async () => {
    const detail = await detailOf()
    const wire = wireOf(detail, { ...detail.form, method: 'existing', text: 'PEM' })
    expect(wire).toEqual({
      crlmethod: 'existing',
      descr: 'Lab CA revocation list',
      lifetime: '9999',
      text: 'PEM',
    })
  })
})

describe('saving', () => {
  beforeEach(async () => {
    // The key of the authority is known from the table's rows.
    vi.mocked(postSearch).mockResolvedValue({
      rows: authoritySearch.rows.map((row) => ({ ...row, prv: 'BASE64-KEY' })),
    })
    await store.list.load()
    await flushPromises()
  })

  it('saves a list, then reloads the table and counts that authority again', async () => {
    await store.editor.open(LAB)
    // What the firewall says once it has saved.
    vi.mocked(postJson).mockImplementation(async () => {
      answers['/trust/crl/get/{caref}'] = listAnswer({ [WEB!]: '1', [VPN!]: '4' })
      return { status: 'saved' }
    })
    vi.mocked(getJson).mockClear()

    expect(await store.editor.save({ ...store.editor.detail!.form })).toBe(true)
    await flushPromises()

    expect(postJson).toHaveBeenCalledWith(
      '/trust/crl/set/{caref}',
      { crl: expect.objectContaining({ crlmethod: 'internal' }) },
      { caref: LAB },
      expect.anything()
    )
    expect(requested('/trust/crl/search')).toHaveLength(1)
    // Once to check the list before posting, once for the count, which is not asked for twice.
    expect(requested('/trust/crl/get/{caref}')).toEqual([LAB, LAB])
    expect(store.counts.byId[LAB]).toEqual({ state: 'done', count: 2 })
    expect(emit).toHaveBeenCalledWith('notify', {
      severity: 'success',
      message: {
        key: 'settings.certificates.revocation.notify.saved',
        params: { name: 'Lab CA revocation list' },
      },
    })
  })

  it('shows what the firewall rejects on the field, `crlmethod` as `method`', async () => {
    vi.mocked(postJson).mockResolvedValue({
      status: 'failed',
      validations: {
        'crl.descr': 'Description should be a string between 1 and 255 characters.',
        'crl.crlmethod': 'Invalid method nope',
        'crl.text': 'Invalid CRL provided.',
      },
    })
    await store.editor.open(LAB)
    expect(await store.editor.save({ ...store.editor.detail!.form, method: 'existing' })).toBe(
      false
    )

    expect(store.editor.validations).toEqual({
      descr: 'Description should be a string between 1 and 255 characters.',
      method: 'Invalid method nope',
      text: 'Invalid CRL provided.',
    })
    expect(store.editor.saveError).toBeNull()
  })

  it('shows an error that belongs to no field as the firewall says it, and nothing else', async () => {
    vi.mocked(postJson).mockResolvedValue({
      status: 'failed',
      validations: { 'crl.caref': 'Certificate private key missing' },
    })
    await store.editor.open(LAB)
    expect(await store.editor.save({ ...store.editor.detail!.form })).toBe(false)

    expect(rendered(store.editor.saveError)).toBe(
      'The firewall did not save the revocation list. Certificate private key missing'
    )
    expect(store.editor.validations).toEqual({})
  })

  it('puts a message of the firewall that belongs to no field beside one that does', async () => {
    vi.mocked(postJson).mockResolvedValue({
      status: 'failed',
      validations: { 'crl.caref': 'Certificate private key missing', 'crl.descr': 'Too short.' },
    })
    await store.editor.open(LAB)
    await store.editor.save({ ...store.editor.detail!.form })
    expect(store.editor.validations).toEqual({ descr: 'Too short.' })
    expect(rendered(store.editor.saveError)).toContain('Certificate private key missing')
  })

  it('shows a refusal without any message as that', async () => {
    vi.mocked(postJson).mockResolvedValue({ status: 'failed' })
    await store.editor.open(LAB)
    expect(await store.editor.save({ ...store.editor.detail!.form })).toBe(false)
    expect(rendered(store.editor.saveError)).toBe('The firewall did not save the revocation list.')
  })

  it.each([
    [{ serial: 'x1' }, 'serial', 'Enter a whole number.'],
    [{ lifetime: '0' }, 'lifetime', 'Enter a whole number of days, 1 or more.'],
    [{ lifetime: '' }, 'lifetime', 'Enter a whole number of days, 1 or more.'],
  ])('does not send %j: the firewall checks neither', async (change, field, message) => {
    await store.editor.open(LAB)
    expect(await store.editor.save({ ...store.editor.detail!.form, ...change })).toBe(false)
    expect(postJson).not.toHaveBeenCalled()
    expect(store.editor.validations[field]).toBe(message)
  })

  describe('what the store refuses to send', () => {
    const changed =
      'The firewall did not save the revocation list. The revocation list was changed after it was opened. Close the drawer and open it again before saving.'

    it.each([
      ['its serial', () => listAnswer({ [VPN!]: '4' }, { serial: '4' })],
      ['a reason', () => listAnswer({ [VPN!]: '4', [WEB!]: '1' })],
      ['its description', () => listAnswer({ [VPN!]: '4' }, { descr: 'Renamed' })],
      ['its lifetime', () => listAnswer({ [VPN!]: '4' }, { lifetime: '30' })],
      ['its text', () => listAnswer({ [VPN!]: '4' }, { text: 'NEW' })],
    ])('a list whose %s was changed after it was opened', async (_, later) => {
      await store.editor.open(LAB)
      answers['/trust/crl/get/{caref}'] = later()
      expect(await store.editor.save({ ...store.editor.detail!.form })).toBe(false)
      expect(postJson).not.toHaveBeenCalled()
      expect(rendered(store.editor.saveError)).toBe(changed)
    })

    it('anything, while it is not known whether the authority has a key', async () => {
      setActivePinia(createPinia())
      const fresh = useRevocationStore()
      await fresh.editor.open(LAB)
      expect(await fresh.editor.save({ ...fresh.editor.detail!.form })).toBe(false)
      expect(postJson).not.toHaveBeenCalled()
      expect(rendered(fresh.editor.saveError)).toContain(
        'It is not known whether the firewall holds a private key'
      )
    })

    it('anything, when the table could not be loaded', async () => {
      setActivePinia(createPinia())
      const fresh = useRevocationStore()
      vi.mocked(postSearch).mockRejectedValue(new Error('down'))
      await fresh.list.load()
      await fresh.editor.open(LAB)
      expect(await fresh.editor.save({ ...fresh.editor.detail!.form })).toBe(false)
      expect(postJson).not.toHaveBeenCalled()
    })

    it('anything, for an authority that the table does not list', async () => {
      await store.editor.open('other')
      expect(await store.editor.save({ ...store.editor.detail!.form })).toBe(false)
      expect(postJson).not.toHaveBeenCalled()
    })

    it('anything, for an authority whose key is not known', async () => {
      vi.mocked(postSearch).mockResolvedValue({ rows: [] })
      await store.list.load()
      await store.editor.open(LAB)
      expect(await store.editor.save({ ...store.editor.detail!.form })).toBe(false)
      expect(postJson).not.toHaveBeenCalled()
    })

    it('anything, when the authorities were asked for again while the list loaded', async () => {
      setActivePinia(createPinia())
      const fresh = useRevocationStore()
      vi.mocked(postSearch)
        .mockResolvedValueOnce(authoritySearch)
        .mockReturnValueOnce(new Promise(() => {}))
      const loading = fresh.list.load()
      void useAuthoritiesStore().list.load()
      await loading
      await fresh.editor.open(LAB)
      expect(await fresh.editor.save({ ...fresh.editor.detail!.form })).toBe(false)
      expect(postJson).not.toHaveBeenCalled()
    })

    it('an internal list for an authority without a key: an imported one is sent', async () => {
      vi.mocked(postSearch).mockResolvedValue(authoritySearch)
      await store.list.load()
      await store.editor.open(LAB)
      expect(await store.editor.save({ ...store.editor.detail!.form, method: 'internal' })).toBe(
        true
      )
      expect(vi.mocked(postJson).mock.calls[0]![1]).toMatchObject({
        crl: { crlmethod: 'existing' },
      })
    })
  })

  it('does not check what an imported list does not use', async () => {
    await store.editor.open(LAB)
    const form = {
      ...store.editor.detail!.form,
      method: 'existing' as const,
      serial: 'x',
      lifetime: '',
    }
    expect(await store.editor.save(form)).toBe(true)
  })
})

describe('removal', () => {
  it('removes the list, forgets its count and reloads the table', async () => {
    await store.list.load()
    await flushPromises()
    vi.mocked(postJson).mockResolvedValue({ status: 'deleted' })
    searchAnswer = searchFixture

    expect(await store.removal.run(LAB, 'froggleca')).toBe(true)

    expect(postJson).toHaveBeenCalledWith(
      '/trust/crl/del/{caref}',
      {},
      { caref: LAB },
      expect.anything()
    )
    expect(store.list.rows[0]).toMatchObject({ id: LAB, hasList: false })
    expect(store.counts.byId[LAB]).toBeUndefined()
    expect(emit).toHaveBeenCalledWith('notify', {
      severity: 'success',
      message: {
        key: 'settings.certificates.revocation.notify.removed',
        params: { name: 'froggleca' },
      },
    })
  })

  it.each([
    [
      'not found',
      'Could not remove the revocation list of "froggleca". The authority has no revocation list to remove.',
    ],
    ['failed', 'Could not remove the revocation list of "froggleca".'],
  ])('says so when the firewall answers "%s"', async (status, message) => {
    store.removal.attach()
    vi.mocked(postJson).mockResolvedValue({ status })
    expect(await store.removal.run(LAB, 'froggleca')).toBe(false)
    expect(rendered(store.removal.error)).toBe(message)
  })
})

describe('downloads', () => {
  it('saves the list as the firewall has it, under its description', async () => {
    expect(await store.download.run(LAB, 'crl', 'froggleca')).toBe(true)
    expect(saveText).toHaveBeenCalledWith(getFixture.crl.text, 'Lab CA revocation list.crl')
  })

  it('saves the OCSP index as index.txt', async () => {
    expect(await store.download.run(LAB, 'ocsp', 'froggleca')).toBe(true)
    expect(saveText).toHaveBeenCalledWith(ocspFixture.payload, 'index.txt')
  })

  it.each(['crl', 'ocsp'] as const)(
    "shows the firewall's message when the %s is refused",
    async (kind) => {
      store.download.attach()
      vi.mocked(getJson).mockRejectedValue(refused('No such thing.'))
      expect(await store.download.run(LAB, kind, 'froggleca')).toBe(false)
      expect(rendered(store.download.error)).toBe('No such thing.')
    }
  )

  it.each([
    [
      'crl',
      'Could not download the revocation list of "froggleca". The firewall returned nothing to download.',
    ],
    [
      'ocsp',
      'Could not download the OCSP index of "froggleca". The firewall returned nothing to download.',
    ],
  ] as const)('says that the %s is empty, when there is nothing to save', async (kind, message) => {
    store.download.attach()
    answers['/trust/crl/get/{caref}'] = blankFixture
    answers['/trust/crl/get_ocsp_info_data/{caref}'] = emptyOcspFixture
    vi.mocked(saveText).mockImplementation(
      (await vi.importActual<typeof import('@/lib/download')>('@/lib/download')).saveText
    )
    expect(await store.download.run(LAB, kind, 'froggleca')).toBe(false)
    expect(rendered(store.download.error)).toBe(message)
  })
})
