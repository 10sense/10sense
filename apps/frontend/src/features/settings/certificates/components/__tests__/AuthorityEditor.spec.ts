import { recordToasts } from '@/tests/toasts'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { getJson, postJson, postSearch } from '@/lib/api'
import { saveText } from '@/lib/download'
import existingFixture from '@/tests/fixtures/settings/trust-ca-get-existing.handmade.json'
import dumpFixture from '@/tests/fixtures/settings/trust-ca-raw_dump.handmade.json'
import fileFixture from '@/tests/fixtures/settings/trust-ca-generate_file.handmade.json'
import searchFixture from '@/tests/fixtures/settings/trust-ca-search.handmade.json'
import { INVALID_HINT, saveHint } from '@/tests/saveButton'
import AuthorityEditor from '../AuthorityEditor.vue'
import { button, cards, enter, fields, info, query, queryAll, submit, title } from './helpers'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
vi.mock('@/lib/download', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/download')>()),
  saveText: vi.fn(),
}))

enableAutoUnmount(afterEach)

const list = '/settings/certificates/authorities'
const id = searchFixture.rows[0]!.uuid
const edit = `${list}/edit/${id}`
/** Not a key: a text to look for. */
const KEY = '-----BEGIN PRIVATE KEY-----\nNOT-A-REAL-KEY\n-----END PRIVATE KEY-----'

let record: unknown

beforeEach(() => {
  document.body.innerHTML = ''
  record = existingFixture
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) =>
      structuredClone(path === '/trust/ca/raw_dump/{uuid}' ? dumpFixture : record)
    )
  vi.mocked(postJson)
    .mockReset()
    .mockImplementation(async (path) =>
      String(path).startsWith('/tensense/model/') ? { result: 'ok' } : { result: 'saved' }
    )
  vi.mocked(postSearch).mockReset().mockResolvedValue(searchFixture)
  vi.mocked(saveText).mockReset()
})

async function open() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: list, component: { template: '<div />' } },
      { path: `${list}/edit/:id`, component: AuthorityEditor, props: true },
    ],
  })
  await router.push(edit)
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

/** An authority that nothing uses, with a private key on the firewall. */
function removable() {
  record = { ca: { ...existingFixture.ca, refcount: '0', prv_payload: KEY } }
}

/** The requests that save, remove or download; the live checks post too. */
const calls = () =>
  vi.mocked(postJson).mock.calls.filter(([path]) => !String(path).startsWith('/tensense/model/'))

/** The texts of the alerts in the drawer's cards. */
const alerts = () =>
  queryAll('.danger-zone [role=alert], .section-card [role=alert]').map((el) =>
    el.textContent?.trim()
  )

async function askToRemove() {
  button('Remove authority')!.click()
  await vi.waitFor(
    () => expect(button('Remove authority')!.getAttribute('aria-expanded')).toBe('true'),
    { timeout: 4000 }
  )
}

/** The confirmation's own buttons: the label of the one that proceeds repeats the trigger's. */
const popoverButton = (label: string) =>
  [...query('.confirm-popover')!.querySelectorAll('button')].find(
    (b) => b.textContent?.trim() === label
  )!

describe('AuthorityEditor', () => {
  it('shows what the certificate says, the fields that can be changed, and its output', async () => {
    await open()

    expect(title()).toBe('Lab CA')
    expect(cards()).toEqual([
      'Authority',
      'Subject',
      'Output (PEM format)',
      'Certificate info',
      'Danger zone',
    ])
    expect(info().slice(0, 7)).toEqual([
      ['Issuer', 'self-signed'],
      ['Valid from', expect.stringMatching(/2025/)],
      ['Valid to', expect.stringMatching(/2035/)],
      ['Key type', 'RSA-2048'],
      ['Digest algorithm', 'SHA256'],
      // Upstream does not save it, so it is not a field.
      ['OCSP URI', '–'],
      ['Usages', '1'],
    ])
    expect(fields()).toEqual([
      ['Description*(required)', 'Lab CA'],
      ['Serial for next certificate', '2'],
    ])
    expect(info().slice(7)).toEqual([
      ['Common name', 'Lab CA'],
      ['Country code', 'NL'],
      ['State or province', 'Sample'],
      ['City', 'Sample'],
      ['Organization', 'Example'],
      ['Organizational unit', '–'],
      ['Email address', '–'],
    ])
    expect(queryAll('pre').map((pre) => pre.textContent)).toEqual([
      existingFixture.ca.crt_payload,
      dumpFixture.stdout,
    ])
  })

  it('saves the description and the serial and closes', async () => {
    const { path } = await open()
    await enter('authority-descr', 'Lab root')
    await enter('authority-serial', '7')
    await submit()

    expect(calls()).toEqual([
      [
        '/trust/ca/set/{uuid}',
        { ca: { action: 'existing', descr: 'Lab root', serial: '7' } },
        { uuid: id },
        { timeout: 120_000 },
      ],
    ])
    expect(path()).toBe(list)
  })

  it('has the firewall check the description and the serial as they are edited', async () => {
    await open()
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'ca.serial': ['Invalid integer value.'] },
    })
    await enter('authority-serial', 'abc')
    // The rule's own message shows first, then the firewall's.
    await vi.waitFor(() =>
      expect(query('#authority-serial-error')?.textContent?.trim()).toBe('Invalid integer value.')
    )
    expect(query('#authority-serial')!.getAttribute('aria-invalid')).toBe('true')
    expect(postJson).toHaveBeenLastCalledWith(
      '/tensense/model/validate/{module}/{controller}/{path}/{uuid}',
      { ca: { action: 'existing', descr: 'Lab CA', serial: 'abc' } },
      { module: 'trust', controller: 'ca', path: 'ca', uuid: id }
    )
    expect(saveHint()).toBe(INVALID_HINT)
  })

  it('ties a rejected field to its message and stays open', async () => {
    // The check passes; only the save is refused.
    vi.mocked(postJson).mockImplementation(async (path) =>
      String(path).startsWith('/tensense/model/')
        ? { result: 'ok' }
        : { result: 'failed', validations: { 'ca.serial': 'Please enter a valid number.' } }
    )
    const { path } = await open()
    await enter('authority-serial', 'x')
    await submit()
    expect(calls()).toHaveLength(1)

    const input = query('#authority-serial')!
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(input.getAttribute('aria-describedby')?.split(' ')).toContain('authority-serial-error')
    await vi.waitFor(() =>
      expect(document.getElementById('authority-serial-error')?.textContent?.trim()).toBe(
        'Please enter a valid number.'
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
      el.textContent?.includes('Could not load the authority.')
    )
    expect(alert).toBeDefined()
    expect([...alert!.querySelectorAll('button')].map((b) => b.textContent?.trim())).toEqual([
      'Retry',
    ])
    expect(button('Save')).toBeUndefined()
  })

  describe('downloads', () => {
    it('saves the certificate', async () => {
      vi.mocked(postJson).mockResolvedValue(fileFixture)
      await open()
      button('Download certificate')!.click()
      await flushPromises()

      expect(calls()).toEqual([
        ['/trust/ca/generate_file/{uuid}/{type}', {}, { uuid: id, type: 'crt' }],
      ])
      expect(saveText).toHaveBeenCalledExactlyOnceWith(fileFixture.payload, 'Lab CA_crt.pem')
    })

    it('saves the private key straight to a file, without showing it', async () => {
      removable()
      vi.mocked(postJson).mockResolvedValue({ status: 'ok', descr: 'Lab CA', payload: KEY })
      await open()
      button('Download private key')!.click()
      await flushPromises()

      expect(saveText).toHaveBeenCalledExactlyOnceWith(KEY, 'Lab CA_prv.pem')
      expect(document.body.textContent).not.toContain('NOT-A-REAL-KEY')
    })

    it('offers no private key that the firewall does not hold', async () => {
      await open()
      expect(button('Download certificate')).toBeDefined()
      expect(button('Download private key')).toBeUndefined()
      expect(query('.route-drawer')?.textContent).toContain(
        'The private key is not stored on this firewall.'
      )
    })

    it('does not show the private key that the firewall sends with the record', async () => {
      removable()
      await open()
      expect(document.body.textContent).not.toContain('NOT-A-REAL-KEY')
      expect(
        queryAll<HTMLInputElement>('input, textarea').some((field) =>
          field.value.includes('NOT-A-REAL-KEY')
        )
      ).toBe(false)
    })

    it('says why a download failed', async () => {
      vi.mocked(postJson).mockResolvedValue({ status: 'failed', error: 'Missing certificate' })
      await open()
      button('Download certificate')!.click()
      await flushPromises()
      expect(alerts()).toContain(
        'Could not download the certificate of "Lab CA". Missing certificate'
      )
      expect(saveText).not.toHaveBeenCalled()
    })
  })

  // Opening the confirmation is slow on a busy machine.
  describe('removal', { timeout: 15_000 }, () => {
    it('is not offered for an authority in use', async () => {
      await open()
      expect(button('Remove authority')!.hasAttribute('disabled')).toBe(true)
      expect(query('.route-drawer')?.textContent).toContain(
        'This authority is in use and cannot be removed.'
      )
      button('Remove authority')!.click()
      await flushPromises()
      expect(query('.confirm-popover')).toBeNull()
      expect(calls()).toEqual([])
    })

    it('removes nothing until that is confirmed', async () => {
      removable()
      const { path } = await open()
      await askToRemove()
      expect(query('.confirm-popover')!.textContent).toContain('Remove "Lab CA"?')
      expect(query('.confirm-popover')!.textContent).toContain('This cannot be undone.')
      popoverButton('Cancel').click()
      await flushPromises()
      expect(calls()).toEqual([])
      expect(path()).toBe(edit)
    })

    it('removes the authority once confirmed, and closes', async () => {
      removable()
      vi.mocked(postJson).mockResolvedValue({ result: 'deleted' })
      const { path } = await open()
      await askToRemove()
      popoverButton('Remove authority').click()
      await flushPromises()

      expect(calls()).toEqual([['/trust/ca/del/{uuids}', {}, { uuids: id }, { timeout: 120_000 }]])
      await vi.waitFor(() => expect(path()).toBe(list))
    })

    it('shows the firewall’s reason for refusing, and stays open', async () => {
      removable()
      vi.mocked(postJson).mockResolvedValue({ result: 'not found' })
      const { path } = await open()
      await askToRemove()
      popoverButton('Remove authority').click()
      await flushPromises()

      expect(alerts()).toContain('Could not remove the authority "Lab CA".')
      expect(path()).toBe(edit)
    })
  })

  it('says so when there is no certificate info', async () => {
    vi.mocked(getJson).mockImplementation(async (path) =>
      structuredClone(path === '/trust/ca/raw_dump/{uuid}' ? [] : record)
    )
    await open()
    expect(query('.route-drawer')?.textContent).toContain(
      'No certificate information is available.'
    )
  })
})
