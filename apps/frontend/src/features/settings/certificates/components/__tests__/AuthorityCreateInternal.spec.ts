import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { getJson, postJson } from '@/lib/api'
import AuthorityCreateInternal from '../AuthorityCreateInternal.vue'
import { cards, enter, labels, mountOnForm, query } from './helpers'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))

enableAutoUnmount(afterEach)

const subject = {
  commonname: 'Lab CA',
  country: 'DE',
  state: 'Berlin',
  city: 'Berlin',
  organization: 'Example',
  email: 'ca@example.org',
  ocsp_uri: 'http://ocsp.example.org',
}

beforeEach(() => void (document.body.innerHTML = ''))

const mountIt = (issuer: unknown = subject) => mountOnForm(AuthorityCreateInternal, issuer)
const asked = () => vi.mocked(getJson).mock.calls.filter(([path]) => path !== '/trust/ca/get')

describe('AuthorityCreateInternal', () => {
  it('has the key, the issuer, the subject and the OCSP address', async () => {
    await mountIt()
    expect(cards()).toEqual(['Key', 'General'])
    expect(labels()).toEqual([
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
    ])
  })

  it('edits the form it is given', async () => {
    const { form } = await mountIt()
    await enter('authority-key_type', 'prime256v1')
    await enter('authority-commonname', 'Sub CA')
    await enter('authority-ocsp_uri', 'http://ocsp.example.org')
    expect(form.draft).toMatchObject({
      key_type: 'prime256v1',
      commonname: 'Sub CA',
      ocsp_uri: 'http://ocsp.example.org',
    })
  })

  it('asks nothing of an issuer when it opens', async () => {
    await mountIt()
    await flushPromises()
    expect(asked()).toEqual([])
  })

  describe('choosing an issuer', () => {
    it('fills in its subject, but not the common name', async () => {
      const { form } = await mountIt()
      await enter('authority-commonname', 'Sub CA')
      await enter('authority-caref', '6b17224b09bf4')

      expect(asked()).toEqual([['/trust/ca/ca_info/{caref}', { caref: '6b17224b09bf4' }]])
      expect(form.draft).toMatchObject({
        caref: '6b17224b09bf4',
        country: 'DE',
        state: 'Berlin',
        city: 'Berlin',
        organization: 'Example',
        email: 'ca@example.org',
        ocsp_uri: 'http://ocsp.example.org',
        commonname: 'Sub CA',
      })
    })

    it('keeps what the issuer does not say', async () => {
      const { form } = await mountIt({ city: 'Utrecht' })
      await enter('authority-state', 'Zuid')
      await enter('authority-caref', '6b17224b09bf4')
      expect(form.draft).toMatchObject({ city: 'Utrecht', state: 'Zuid', country: 'NL' })
    })

    it('leaves a country that is not one of the choices', async () => {
      const { form } = await mountIt({ country: 'XX', city: 'Utrecht' })
      await enter('authority-caref', '6b17224b09bf4')
      expect(form.draft).toMatchObject({ country: 'NL', city: 'Utrecht' })
    })

    it('fills in nothing for self-signed', async () => {
      const { form } = await mountIt()
      await enter('authority-caref', '6b17224b09bf4')
      await enter('authority-state', 'Mine')
      await enter('authority-caref', '')
      expect(form.draft?.state).toBe('Mine')
    })

    it('uses the answer to the last choice only', async () => {
      const { form } = await mountIt()
      let resolveFirst!: (value: unknown) => void
      vi.mocked(getJson).mockImplementationOnce(
        () => new Promise((resolve) => (resolveFirst = resolve))
      )
      await enter('authority-caref', '6b17224b09bf4')
      vi.mocked(getJson).mockResolvedValue({ city: 'Second' })
      await enter('authority-caref', '6b17225f884d9')
      resolveFirst({ city: 'First' })
      await flushPromises()
      expect(form.draft?.city).toBe('Second')
    })

    it('does not touch a form that has gone', async () => {
      const { form, wrapper } = await mountIt()
      let resolve!: (value: unknown) => void
      vi.mocked(getJson).mockImplementationOnce(() => new Promise((r) => (resolve = r)))
      await enter('authority-caref', '6b17224b09bf4')
      wrapper.unmount()
      resolve({ city: 'Late' })
      await flushPromises()
      expect(form.draft?.city).toBe('')
    })
  })

  it('ties a message of the firewall to its field', async () => {
    await mountIt()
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
    const input = query('#authority-lifetime')!
    expect(input.getAttribute('aria-describedby')).toBe('authority-lifetime-error')
  })
})
