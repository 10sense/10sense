import { optionLabels, chosenValue } from '@/tests/select'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { getJson, postJson, postSearch } from '@/lib/api'
import { saveText } from '@/lib/download'
import { httpError } from '@/tests/apiErrors'
import blankFixture from '@/tests/fixtures/settings/trust-crl-get.json'
import dumpFixture from '@/tests/fixtures/settings/trust-crl-raw_dump-list.handmade.json'
import getFixture from '@/tests/fixtures/settings/trust-crl-get-list.handmade.json'
import ocspFixture from '@/tests/fixtures/settings/trust-crl-get_ocsp_info_data-list.handmade.json'
import authorityFixture from '@/tests/fixtures/settings/trust-ca-search.handmade.json'
import searchFixture from '@/tests/fixtures/settings/trust-crl-search.handmade.json'
import { useRevocationStore } from '../../stores/revocation'
import RevocationEditor from '../RevocationEditor.vue'
import { button, cards, enter, fields, labels, query, queryAll, submit, title } from './helpers'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
vi.mock('@/lib/download', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/download')>()),
  saveText: vi.fn(),
}))

enableAutoUnmount(afterEach)

const list = '/settings/certificates/revocation'
const LAB = '6b17224b09bf4'
const [WEB, VPN, SPARE] = Object.keys(getFixture.crl.revoked_reason_0)

let answers: Record<string, unknown>
/** What the authorities say of their keys: refid to private key. */
let keys: Record<string, string>

beforeEach(() => {
  document.body.innerHTML = ''
  keys = { [LAB]: 'BASE64-KEY' }
  answers = {
    '/trust/crl/search': searchFixture,
    '/trust/crl/get/{caref}': getFixture,
    '/trust/crl/raw_dump/{caref}': dumpFixture,
    '/trust/crl/get_ocsp_info_data/{caref}': ocspFixture,
  }
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => structuredClone(answers[path]))
  vi.mocked(postJson).mockReset().mockResolvedValue({ status: 'saved' })
  vi.mocked(postSearch)
    .mockReset()
    .mockImplementation(async () => ({
      rows: authorityFixture.rows.map((row) => ({
        ...row,
        ...(keys[row.refid] && { prv: keys[row.refid] }),
      })),
    }))
  vi.mocked(saveText).mockReset()
})

/** The list of the fixture with its revoked certificates as given (id to code), and a method. */
function listAnswer(revoked: Record<string, string>, method = 'internal') {
  const crl = structuredClone(getFixture.crl) as Record<string, unknown>
  for (let code = 0; code < 7; code++) {
    const lists = crl[`revoked_reason_${code}`] as Record<string, { selected: string }>
    for (const id of Object.keys(lists))
      lists[id]!.selected = revoked[id] === String(code) ? '1' : '0'
  }
  crl.crlmethod = {
    internal: { value: 'Internal', selected: method === 'internal' ? '1' : '0' },
    existing: { value: 'Import existing', selected: method === 'existing' ? '1' : '0' },
  }
  return { crl }
}

async function open(id = LAB, rows: 'loaded' | 'loading' | 'failed' = 'loaded') {
  const pinia = createPinia()
  setActivePinia(pinia)
  // The tab's view loads the rows; the drawer reads them.
  if (rows === 'loading') {
    // The rows are on their way, and do not arrive.
    vi.mocked(postSearch).mockReturnValue(new Promise(() => {}))
    void useRevocationStore().list.load()
  } else {
    if (rows === 'failed') vi.mocked(postSearch).mockRejectedValue(new Error('down'))
    await useRevocationStore().list.load()
  }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: list, component: { template: '<div />' } },
      { path: `${list}/edit/:id`, component: RevocationEditor, props: true },
    ],
  })
  await router.push(`${list}/edit/${id}`)
  mount(RouterView, {
    attachTo: document.body,
    global: {
      plugins: [pinia, router],
      stubs: { transition: false },
    },
  })
  await flushPromises()
  return { path: () => router.currentRoute.value.path }
}

/** The control that sets the reason of the certificate with this name. */
const reason = (name: string) => {
  const label = queryAll<HTMLLabelElement>('label').find((el) => el.textContent?.trim() === name)
  return document.getElementById(label!.htmlFor)!
}

const sentRequest = () => vi.mocked(postJson).mock.calls[0]!

describe('RevocationEditor of an authority with a key and a list', () => {
  it('shows the list, one reason per certificate, its info and the actions on it', async () => {
    await open()

    expect(title()).toBe('froggleca')
    expect(cards()).toEqual(['Revocation list', 'Revoked certificates', 'CRL info', 'Remove'])
    expect(fields()).toEqual([
      ['Method', 'internal'],
      ['Description', 'Lab CA revocation list'],
      ['Serial', '3'],
      ['Lifetime (days)', '9999'],
      ['Web GUI TLS certificate', ''],
      ['Retired VPN client (sample)', '4'],
      ['Spare client (sample)', ''],
    ])
    expect(optionLabels(query('#revocation-method'))).toEqual(['Internal', 'Import existing'])
    expect(optionLabels(reason('Retired VPN client (sample)'))).toEqual([
      'Not revoked',
      'Unspecified',
      'Key compromise',
      'CA compromise',
      'Affiliation changed',
      'Superseded',
      'Cessation of operation',
      'Certificate hold',
    ])
    expect(query('pre, .output-block')?.textContent ?? document.body.textContent).toContain(
      'Revoked Certificates'
    )
    expect(button('Download CRL')).toBeDefined()
    expect(button('Download OCSP index')).toBeDefined()
    expect(button('Remove revocation list')).toBeDefined()
    expect(button('Save')).toBeDefined()
  })

  it('saves at once, with no confirmation: the unchanged list, then closes', async () => {
    const { path } = await open()
    await submit()

    expect(sentRequest()[1]).toEqual({
      crl: expect.objectContaining({ revoked_reason_4: VPN, crlmethod: 'internal' }),
    })
    expect(path()).toBe(list)
  })

  it('sends the reason that was chosen for a certificate', async () => {
    await open()
    await enter(reason('Web GUI TLS certificate').id, '1')
    await submit()

    expect(sentRequest()[1]).toEqual({
      crl: expect.objectContaining({ revoked_reason_1: WEB, revoked_reason_4: VPN }),
    })
  })

  it("shows the firewall's message above the fields when it belongs to no field, and stays open", async () => {
    vi.mocked(postJson).mockResolvedValue({
      status: 'failed',
      validations: { 'crl.caref': 'Certificate private key missing' },
    })
    const { path } = await open()
    await enter('revocation-descr', 'Edited')
    await submit()

    await vi.waitFor(() =>
      expect(query('[role=alert]')?.textContent).toContain('Certificate private key missing')
    )
    expect(path()).toBe(`${list}/edit/${LAB}`)
  })

  it('shows a rejection of the description on its field', async () => {
    vi.mocked(postJson).mockResolvedValue({
      status: 'failed',
      validations: { 'crl.descr': 'Description should be a string between 1 and 255 characters.' },
    })
    await open()
    await enter('revocation-descr', '')
    await submit()

    await vi.waitFor(() =>
      expect(query('#revocation-descr-error')?.textContent).toBe(
        'Description should be a string between 1 and 255 characters.'
      )
    )
  })

  it('says on the card that saving replaces the list, and what that means for a certificate shown as not revoked', async () => {
    await open()
    expect(document.body.textContent).toContain(
      'Saving replaces the list. A certificate shown as Not revoked will not be on it.'
    )
  })

  it('warns, before Save, that an imported list is replaced by the reasons chosen, and saves anyway', async () => {
    // An imported list records no revoked certificates.
    answers['/trust/crl/get/{caref}'] = listAnswer({}, 'existing')
    await open()
    // Shown as imported, with nothing recorded to forget: no warning yet.
    expect(query('.v-alert.text-warning')).toBeNull()
    await enter('revocation-method', 'internal')
    expect(query('.v-alert.text-warning')?.textContent).toContain(
      'The list is an imported one now.'
    )
    await submit()
    expect(postJson).toHaveBeenCalled()
  })

  it('warns that an imported save forgets the revoked certificates, when the list has some', async () => {
    await open()
    expect(query('.v-alert.text-warning')).toBeNull()
    await enter('revocation-method', 'existing')
    expect(query('.v-alert.text-warning')?.textContent).toContain(
      'removes the revoked certificates that the firewall has recorded'
    )
  })

  it('does not warn of that for a list with no revoked certificates', async () => {
    answers['/trust/crl/get/{caref}'] = listAnswer({})
    await open()
    await enter('revocation-method', 'existing')
    expect(query('.v-alert.text-warning')).toBeNull()
  })

  it('tells two certificates with one description apart by their identifiers', async () => {
    const crl = structuredClone(getFixture.crl) as unknown as Record<
      string,
      Record<string, { value: string }>
    >
    for (let code = 0; code < 7; code++)
      crl[`revoked_reason_${code}`]![SPARE!]!.value = 'Web GUI TLS certificate'
    answers['/trust/crl/get/{caref}'] = { crl }
    await open()
    expect(labels()).toEqual(
      expect.arrayContaining([
        `Web GUI TLS certificate (${WEB})`,
        `Web GUI TLS certificate (${SPARE})`,
      ])
    )
    expect(labels()).toContain('Retired VPN client (sample)')
  })

  it('downloads the list and the OCSP index through the store', async () => {
    await open()
    button('Download CRL')!.click()
    await flushPromises()
    expect(saveText).toHaveBeenLastCalledWith(getFixture.crl.text, 'Lab CA revocation list.crl')
    button('Download OCSP index')!.click()
    await flushPromises()
    expect(saveText).toHaveBeenLastCalledWith(ocspFixture.payload, 'index.txt')
  })

  it('says why a download failed, in the card', async () => {
    await open()
    vi.mocked(saveText).mockImplementation(() => {
      throw new Error('no browser')
    })
    button('Download CRL')!.click()
    await vi.waitFor(() =>
      expect(
        queryAll('.danger-zone [role=alert], .section-card [role=alert]')
          .map((el) => el.textContent?.trim())
          .filter(Boolean)
      ).toEqual([
        'Could not download the revocation list of "froggleca". The firewall sent an unexpected answer.',
      ])
    )
  })

  it('removes the list only after it is confirmed, and then closes', async () => {
    vi.mocked(postJson).mockResolvedValue({ status: 'deleted' })
    const { path } = await open()
    button('Remove revocation list')!.click()
    await vi.waitFor(() => expect(document.activeElement?.textContent?.trim()).toBe('Cancel'), 5000)
    expect(postJson).not.toHaveBeenCalled()

    button('Proceed')!.click()
    await vi.waitFor(() => expect(path()).toBe(list))
    expect(postJson).toHaveBeenCalledWith(
      '/trust/crl/del/{caref}',
      {},
      { caref: LAB },
      expect.anything()
    )
  })

  it('stays usable with many certificates: a filter narrows the reasons and keeps what was chosen', async () => {
    const crl = structuredClone(getFixture.crl) as Record<string, unknown>
    const many = Object.fromEntries(
      Array.from({ length: 30 }, (_, i) => [`c${i}`, { value: `Client ${i}`, selected: '0' }])
    )
    for (let code = 0; code < 7; code++) crl[`revoked_reason_${code}`] = structuredClone(many)
    answers['/trust/crl/get/{caref}'] = { crl }
    answers['/trust/crl/get_ocsp_info_data/{caref}'] = { payload: '' }
    await open()

    await enter(reason('Client 7').id, '2')
    await enter('revocation-filter', 'client 2')
    expect(
      queryAll('label')
        .map((l) => l.textContent?.trim())
        .filter((l) => l?.startsWith('Client'))
    ).toHaveLength(11)
    await enter('revocation-filter', '')
    expect(chosenValue(reason('Client 7'))).toBe('2')
    expect(document.body.textContent).toContain('1 of 30 certificates revoked.')
  })

  it('does not save when Enter is pressed in the filter', async () => {
    const crl = structuredClone(getFixture.crl) as Record<string, unknown>
    const many = Object.fromEntries(
      Array.from({ length: 12 }, (_, i) => [`c${i}`, { value: `Client ${i}`, selected: '0' }])
    )
    for (let code = 0; code < 7; code++) crl[`revoked_reason_${code}`] = structuredClone(many)
    answers['/trust/crl/get/{caref}'] = { crl }
    answers['/trust/crl/get_ocsp_info_data/{caref}'] = { payload: '' }
    await open()

    const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
    query('#revocation-filter')!.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
  })

  it('switches to the CRL data of an imported list, and sends it with no reasons', async () => {
    await open()
    await enter('revocation-method', 'existing')

    expect(cards()).toEqual(['Revocation list', 'CRL info', 'Remove'])
    expect(query('.v-alert.text-warning')?.textContent).toContain(
      'removes the revoked certificates'
    )
    await enter('revocation-text', 'PEM')
    await submit()

    expect(sentRequest()[1]).toEqual({
      crl: {
        crlmethod: 'existing',
        descr: 'Lab CA revocation list',
        lifetime: '9999',
        text: 'PEM',
      },
    })
  })
})

describe('RevocationEditor of an authority without a list', () => {
  beforeEach(() => {
    answers['/trust/crl/get/{caref}'] = blankFixture
  })

  it('has no info and no Remove, and offers every certificate as not revoked', async () => {
    await open()
    expect(cards()).toEqual(['Revocation list', 'Revoked certificates'])
    expect(button('Remove revocation list')).toBeUndefined()
    expect(query('#revocation-descr')).not.toBeNull()
    expect(document.body.textContent).toContain('This authority has issued no certificates.')
  })
})

describe('RevocationEditor of an authority without a private key', () => {
  beforeEach(() => {
    keys = {}
    answers['/trust/crl/get/{caref}'] = blankFixture
  })

  it('offers import only: method, description and CRL data', async () => {
    await open()

    expect(cards()).toEqual(['Revocation list'])
    expect(query('.v-alert.text-warning')?.textContent).toContain(
      'has no private key on the firewall'
    )
    expect(fields()).toEqual([
      ['Method', 'existing'],
      ['Description', ''],
      ['CRL data', ''],
    ])
    expect(optionLabels(query('#revocation-method'))).toEqual(['Import existing'])
  })

  it('sends an imported list, whatever the method of the list that was there', async () => {
    answers['/trust/crl/get/{caref}'] = getFixture
    await open()
    // The list has revoked certificates, and the save forgets them.
    expect(query('.v-alert.text-warning + .v-alert.text-warning')?.textContent).toContain(
      'removes the revoked certificates'
    )
    await enter('revocation-text', 'PEM')
    await submit()

    expect(sentRequest()[1]).toEqual({
      crl: expect.objectContaining({ crlmethod: 'existing', text: 'PEM' }),
    })
  })

  it('shows the rejection of the CRL data on its field', async () => {
    vi.mocked(postJson).mockResolvedValue({
      status: 'failed',
      validations: { 'crl.text': 'Invalid CRL provided.' },
    })
    await open()
    await enter('revocation-text', 'nonsense')
    await submit()
    await vi.waitFor(() =>
      expect(query('#revocation-text-error')?.textContent).toBe('Invalid CRL provided.')
    )
  })
})

describe('RevocationEditor while it is not known whether the authority has a key', () => {
  it.each([
    ['the rows are loading', 'loading'],
    ['the rows could not be loaded', 'failed'],
  ] as const)('offers no Save when %s', async (_, rows) => {
    await open(LAB, rows)
    expect(button('Save')).toBeUndefined()
    expect(button('Close')).toBeDefined()
    await submit()
    expect(postJson).not.toHaveBeenCalled()
  })

  it('says so when the authorities did not tell, and offers no Save', async () => {
    vi.mocked(postSearch).mockResolvedValueOnce({ rows: [] })
    await open()
    expect(document.body.textContent).toContain('It is not known whether the firewall holds')
    expect(document.body.textContent).not.toContain('no private key')
    expect(button('Save')).toBeUndefined()
    await submit()
    expect(postJson).not.toHaveBeenCalled()
    expect(button('Retry')).toBeUndefined()
  })

  it.each(['the lists', 'the authorities'])('says in place that %s were refused', async (what) => {
    if (what === 'the lists') {
      vi.mocked(getJson).mockImplementation(async (path) => {
        if (path === '/trust/crl/search') throw httpError(403)
        return structuredClone(answers[path])
      })
    } else vi.mocked(postSearch).mockRejectedValue(httpError(403))
    await open()
    expect(query('[role=alert].v-alert')?.textContent).toContain('lacks the privilege')
    expect(button('Save')).toBeUndefined()
  })

  it('offers no Save for an authority that has no row, and sends nothing', async () => {
    answers['/trust/crl/get/{caref}'] = blankFixture
    await open('nope')
    expect(button('Save')).toBeUndefined()
    await submit()
    expect(postJson).not.toHaveBeenCalled()
  })
})

describe('RevocationEditor of an authority that is not there', () => {
  it('says so, and offers nothing to save', async () => {
    answers['/trust/crl/get/{caref}'] = blankFixture
    await open('nope')
    expect(document.body.textContent).toContain('This entry was not found.')
    expect(cards()).toEqual([])
  })
})
