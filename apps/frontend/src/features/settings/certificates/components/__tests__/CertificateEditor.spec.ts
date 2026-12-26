import { recordToasts } from '@/tests/toasts'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { getJson, postJson, postSearch } from '@/lib/api'
import { saveBase64, saveText } from '@/lib/download'
import existingFixture from '@/tests/fixtures/settings/trust-cert-get-existing.handmade.json'
import caListFixture from '@/tests/fixtures/settings/trust-cert-ca_list.json'
import dumpFixture from '@/tests/fixtures/settings/trust-cert-raw_dump.handmade.json'
import fileFixture from '@/tests/fixtures/settings/trust-cert-generate_file.handmade.json'
import searchFixture from '@/tests/fixtures/settings/trust-cert-search.handmade.json'
import { INVALID_HINT, saveHint } from '@/tests/saveButton'
import CertificateEditor from '../CertificateEditor.vue'
import { button, cards, enter, fields, info, query, queryAll, submit, title } from './helpers'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
vi.mock('@/lib/download', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/download')>()),
  saveText: vi.fn(),
  saveBase64: vi.fn(),
}))

enableAutoUnmount(afterEach)

const list = '/settings/certificates/certificates'
const id = searchFixture.rows[0]!.uuid
const edit = `${list}/edit/${id}`
/** Not a key: a text to look for. */
const KEY = '-----BEGIN PRIVATE KEY-----\nNOT-A-REAL-KEY\n-----END PRIVATE KEY-----'

let record: unknown

const isCheck = (path: unknown) => String(path).startsWith('/tensense/model/')
/** The requests that save, remove, reissue or download; the live checks post too. */
const calls = () => vi.mocked(postJson).mock.calls.filter(([path]) => !isCheck(path))

/** The record of the fixture: a certificate whose key the firewall holds, in clear. */
function withContent(
  content: { key?: boolean; csr?: boolean; inUse?: boolean; issuer?: string } = { key: true }
) {
  const cert = structuredClone(existingFixture.cert) as Record<string, unknown>
  cert.prv_payload = content.key ? KEY : ''
  cert.csr_payload = content.csr ? 'CSR-PEM' : ''
  cert.in_use = content.inUse ? '1' : '0'
  if (content.issuer !== undefined) {
    const caref = structuredClone(existingFixture.cert.caref) as Record<
      string,
      { value: string; selected: number }
    >
    for (const [key, option] of Object.entries(caref))
      option.selected = key === content.issuer ? 1 : 0
    cert.caref = caref
  }
  record = { cert }
}

beforeEach(() => {
  document.body.innerHTML = ''
  withContent()
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) =>
      structuredClone(
        path === '/trust/cert/raw_dump/{uuid}'
          ? dumpFixture
          : path === '/trust/cert/ca_list'
            ? caListFixture
            : record
      )
    )
  vi.mocked(postJson)
    .mockReset()
    .mockImplementation(async (path) => (isCheck(path) ? { result: 'ok' } : { result: 'saved' }))
  vi.mocked(postSearch).mockReset().mockResolvedValue(searchFixture)
  vi.mocked(saveText).mockReset()
  vi.mocked(saveBase64).mockReset()
})

async function open(recordId = id) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: list, component: { template: '<div />' } },
      { path: `${list}/edit/:id`, component: CertificateEditor, props: true },
    ],
  })
  await router.push(`${list}/edit/${recordId}`)
  mount(RouterView, {
    attachTo: document.body,
    global: {
      plugins: [createPinia(), router],
      stubs: { transition: false },
    },
  })
  await flushPromises()
  return { path: () => router.currentRoute.value.path }
}

/** The texts of the alerts in the drawer's cards (a card with fields is a fieldset). */
const alerts = () =>
  queryAll('.route-drawer [role=alert]')
    .map((el) => el.textContent?.trim())
    .filter(Boolean)

async function askTo(label: string) {
  button(label)!.click()
  await vi.waitFor(() => expect(document.activeElement?.textContent?.trim()).toBe('Cancel'), 5000)
}

/** The confirmation's own buttons: the label of the one that proceeds can repeat the trigger's. */
const popoverButton = (label: string) =>
  [...query('.confirm-popover')!.querySelectorAll('button')].find(
    (b) => b.textContent?.trim() === label
  )!

describe('CertificateEditor', () => {
  it('is read-only for a certificate managed outside the configuration', async () => {
    await open('d41d8cd98f00b204e9800998ecf8427e')

    expect(query('.route-drawer')?.textContent).toContain(
      'This certificate is managed outside the configuration of OPNsense and cannot be changed here.'
    )
    // No field, no Save, no reissue, no removal; looking at it and downloading it still work.
    expect(query('#certificate-descr')).toBeNull()
    expect(button('Save')).toBeUndefined()
    expect(button('Reissue and replace')).toBeUndefined()
    expect(button('Remove certificate')).toBeUndefined()
    expect(button('Download certificate')).toBeDefined()
    expect(cards()).toEqual(['Certificate', 'Subject', 'Output (PEM format)', 'Certificate info'])
  })

  it('shows what the certificate says, the description, the subject and the output', async () => {
    await open()

    expect(title()).toBe('Web GUI TLS certificate')
    expect(cards()).toEqual([
      'Certificate',
      'Subject',
      'Output (PEM format)',
      'Certificate info',
      'Reissue',
      'Danger zone',
    ])
    expect(info().slice(0, 5)).toEqual([
      ['Issuer', 'froggleca'],
      ['Valid from', expect.stringMatching(/2026/)],
      ['Valid to', expect.stringMatching(/2027/)],
      ['Type', 'Server Certificate'],
      ['In use', 'No'],
    ])
    expect(info().slice(5)).toEqual([
      ['Common name', 'fw01.lab.internal'],
      ['Country code', 'NL'],
      ['State or province', 'Sample'],
      ['City', 'Sample'],
      ['Organization', 'Example'],
      ['Organizational unit', '–'],
      ['Email address', '–'],
      ['DNS domain names', 'fw01.lab.internal, fw01'],
      ['IP addresses', '–'],
      ['URIs', '–'],
      ['Email addresses', '–'],
    ])
    expect(fields()).toEqual([
      ['Description*(required)', 'Web GUI TLS certificate'],
      ['PKCS #12 password', ''],
    ])
    expect(queryAll('pre').map((pre) => pre.textContent)).toEqual([
      existingFixture.cert.crt_payload,
      dumpFixture.stdout,
    ])
  })

  it('shows a self-signed certificate as such', async () => {
    withContent({ key: true, issuer: '' })
    await open()
    expect(info()[0]).toEqual(['Issuer', 'Self-signed'])
  })

  it('saves the description with an action that reissues nothing, and closes', async () => {
    const { path } = await open()
    await enter('certificate-descr', 'Web GUI')
    await submit()

    expect(calls()).toEqual([
      [
        '/trust/cert/set/{uuid}',
        { cert: { action: 'import', descr: 'Web GUI' } },
        { uuid: id },
        { timeout: 120_000 },
      ],
    ])
    expect(path()).toBe(list)
  })

  it('has the firewall check the description as it is edited', async () => {
    await open()
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'cert.descr': 'A value is required.' },
    })
    await enter('certificate-descr', '')
    // The rule's own message shows first, then the firewall's.
    await vi.waitFor(() =>
      expect(query('#certificate-descr-error')?.textContent?.trim()).toBe('A value is required.')
    )
    expect(query('#certificate-descr')!.getAttribute('aria-invalid')).toBe('true')
    expect(postJson).toHaveBeenLastCalledWith(
      '/tensense/model/validate/{module}/{controller}/{path}/{uuid}',
      { cert: { action: 'import', descr: '' } },
      { module: 'trust', controller: 'cert', path: 'cert', uuid: id }
    )
    expect(saveHint()).toBe(INVALID_HINT)
  })

  it('ties a rejected field to its message and stays open', async () => {
    // The check passes; only the save is refused.
    vi.mocked(postJson).mockImplementation(async (path) =>
      isCheck(path)
        ? { result: 'ok' }
        : { result: 'failed', validations: { 'cert.descr': 'Please enter a description.' } }
    )
    const { path } = await open()
    await enter('certificate-descr', '')
    await submit()
    expect(calls()).toHaveLength(1)

    expect(query('#certificate-descr')!.getAttribute('aria-invalid')).toBe('true')
    await vi.waitFor(() =>
      expect(document.getElementById('certificate-descr-error')?.textContent?.trim()).toBe(
        'Please enter a description.'
      )
    )
    expect(path()).toBe(edit)
  })

  it('says why it could not be loaded, and has nothing to save', async () => {
    const { errors } = recordToasts()
    vi.mocked(getJson).mockRejectedValue(new Error('down'))
    await open()
    // Inline in the drawer, not as a toast.
    expect(errors()).toEqual([])
    const alert = [...document.querySelectorAll('.route-drawer [role=alert]')].find((el) =>
      el.textContent?.includes('Could not load the certificate.')
    )
    expect(alert).toBeDefined()
    expect([...alert!.querySelectorAll('button')].map((b) => b.textContent?.trim())).toEqual([
      'Retry',
    ])
    expect(button('Save')).toBeUndefined()
  })

  describe('downloads', () => {
    it('offers the certificate, the key and PKCS #12 for a certificate with a key', async () => {
      await open()
      const labels = queryAll<HTMLButtonElement>('button').map((b) => b.textContent?.trim())
      expect(labels).toEqual(
        expect.arrayContaining([
          'Download certificate',
          'Download private key',
          'Download PKCS #12',
        ])
      )
      expect(labels).not.toContain('Download signing request')
    })

    it('offers only the certificate when the key is not on the firewall', async () => {
      withContent({ key: false })
      await open()
      expect(button('Download certificate')).toBeDefined()
      expect(button('Download private key')).toBeUndefined()
      expect(button('Download PKCS #12')).toBeUndefined()
      expect(query('#certificate-pkcs12-password')).toBeNull()
      expect(query('.route-drawer')?.textContent).toContain(
        'The private key is not stored on this firewall.'
      )
    })

    it('offers the signing request of a record that holds one', async () => {
      withContent({ key: false, csr: true })
      vi.mocked(postJson).mockResolvedValue({ status: 'ok', descr: 'Web', payload: 'CSR-PEM' })
      await open()
      button('Download signing request')!.click()
      await flushPromises()
      expect(postJson).toHaveBeenCalledWith(
        '/trust/cert/generate_file/{uuid}/{type}',
        {},
        { uuid: id, type: 'csr' }
      )
      expect(saveText).toHaveBeenCalledWith('CSR-PEM', 'Web_csr.pem')
    })

    it('saves the certificate', async () => {
      vi.mocked(postJson).mockResolvedValue(fileFixture)
      await open()
      button('Download certificate')!.click()
      await flushPromises()
      expect(saveText).toHaveBeenCalledExactlyOnceWith(
        fileFixture.payload,
        'Web GUI TLS certificate_crt.pem'
      )
    })

    it('saves the private key straight to a file, without showing it', async () => {
      vi.mocked(postJson).mockResolvedValue({ status: 'ok', descr: 'Web', payload: KEY })
      await open()
      button('Download private key')!.click()
      await flushPromises()
      expect(saveText).toHaveBeenCalledExactlyOnceWith(KEY, 'Web_prv.pem')
      expect(document.body.textContent).not.toContain('NOT-A-REAL-KEY')
    })

    it('saves a PKCS #12 archive protected by the typed password', async () => {
      vi.mocked(postJson).mockResolvedValue({ status: 'ok', descr: 'Web', payload_b64: 'QUJD' })
      await open()
      await enter('certificate-pkcs12-password', 'secret')
      button('Download PKCS #12')!.click()
      await flushPromises()

      expect(calls()).toEqual([
        [
          '/trust/cert/generate_file/{uuid}/{type}',
          { password: 'secret' },
          { uuid: id, type: 'pkcs12' },
        ],
      ])
      expect(saveBase64).toHaveBeenCalledExactlyOnceWith('QUJD', 'Web_cert.p12')
    })

    it('does not show the key that the firewall sends with the record', async () => {
      await open()
      expect(document.body.textContent).not.toContain('NOT-A-REAL-KEY')
      expect(
        queryAll<HTMLInputElement>('input, textarea').some((f) =>
          f.value.includes('NOT-A-REAL-KEY')
        )
      ).toBe(false)
    })

    it('says why a download failed', async () => {
      vi.mocked(postJson).mockResolvedValue({ status: 'failed', error: 'Missing certificate' })
      await open()
      button('Download certificate')!.click()
      await flushPromises()
      await vi.waitFor(() =>
        expect(alerts()).toContain(
          'Could not download the certificate "Web GUI TLS certificate". Missing certificate'
        )
      )
    })
  })

  describe('reissue', () => {
    it('asks first, and posts the purpose, lifetime and digest explicitly', async () => {
      vi.mocked(postJson).mockResolvedValue({ result: 'saved' })
      const { path } = await open()
      await askTo('Reissue and replace')
      expect(query('.confirm-popover')!.textContent).toContain('Reissue "Web GUI TLS certificate"?')
      expect(calls()).toEqual([])

      button('Reissue')!.click()
      await flushPromises()
      expect(calls()).toEqual([
        [
          '/trust/cert/set/{uuid}',
          {
            cert: {
              action: 'reissue',
              cert_type: 'server_cert',
              lifetime: '365',
              digest: 'sha256',
            },
          },
          { uuid: id },
          { timeout: 120_000 },
        ],
      ])
      expect(path()).toBe(list)
    })

    it('posts nothing when it is not confirmed', async () => {
      const { path } = await open()
      await askTo('Reissue and replace')
      ;(document.activeElement as HTMLElement).click()
      await flushPromises()
      expect(calls()).toEqual([])
      expect(path()).toBe(edit)
    })

    it('is not offered without a key on the firewall, and says why', async () => {
      withContent({ key: false })
      await open()
      expect(button('Reissue and replace')!.hasAttribute('disabled')).toBe(true)
      expect(query('.route-drawer')?.textContent).toContain(
        'A certificate can be reissued only when its private key is stored on this firewall.'
      )
      button('Reissue and replace')!.click()
      await flushPromises()
      expect(query('.confirm-popover')).toBeNull()
    })

    it('is not offered for a self-signed certificate', async () => {
      withContent({ key: true, issuer: '' })
      await open()
      expect(button('Reissue and replace')!.hasAttribute('disabled')).toBe(true)
      expect(query('.route-drawer')?.textContent).toContain(
        'This certificate has no issuing authority on this firewall'
      )
    })

    it('shows the firewall’s reason for refusing, and stays open', async () => {
      vi.mocked(postJson).mockResolvedValue({
        result: 'failed',
        validations: { 'cert.cert_type': 'Option not in list' },
      })
      const { path } = await open()
      await askTo('Reissue and replace')
      button('Reissue')!.click()
      await flushPromises()
      await vi.waitFor(() =>
        expect(alerts()).toContain(
          'Could not reissue the certificate "Web GUI TLS certificate". Option not in list'
        )
      )
      expect(path()).toBe(edit)
    })
  })

  describe('removal', () => {
    it('is not offered for a certificate in use', async () => {
      withContent({ key: true, inUse: true })
      await open()
      expect(button('Remove certificate')!.hasAttribute('disabled')).toBe(true)
      expect(query('.route-drawer')?.textContent).toContain(
        'This certificate is in use and cannot be removed.'
      )
      button('Remove certificate')!.click()
      await flushPromises()
      expect(query('.confirm-popover')).toBeNull()
      expect(calls()).toEqual([])
    })

    it('removes the certificate once confirmed, and closes', async () => {
      vi.mocked(postJson).mockResolvedValue({ result: 'deleted' })
      const { path } = await open()
      await askTo('Remove certificate')
      expect(query('.confirm-popover')!.textContent).toContain('Remove "Web GUI TLS certificate"?')
      popoverButton('Remove certificate').click()
      await flushPromises()

      expect(calls()).toEqual([
        ['/trust/cert/del/{uuids}', {}, { uuids: id }, { timeout: 120_000 }],
      ])
      expect(path()).toBe(list)
    })

    it('shows the firewall’s refusal and stays open', async () => {
      vi.mocked(postJson).mockResolvedValue({ result: 'not found' })
      const { path } = await open()
      await askTo('Remove certificate')
      popoverButton('Remove certificate').click()
      await flushPromises()
      await vi.waitFor(() =>
        expect(alerts()).toContain('Could not remove the certificate "Web GUI TLS certificate".')
      )
      expect(path()).toBe(edit)
    })
  })

  it('says so when there is no certificate info', async () => {
    vi.mocked(getJson).mockImplementation(async (path) =>
      structuredClone(path === '/trust/cert/raw_dump/{uuid}' ? [] : record)
    )
    await open()
    expect(query('.route-drawer')?.textContent).toContain(
      'No certificate information is available.'
    )
  })
})
