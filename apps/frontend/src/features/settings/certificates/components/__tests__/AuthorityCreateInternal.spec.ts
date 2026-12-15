import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { getJson } from '@/lib/api'
import AuthorityCreateInternal from '../AuthorityCreateInternal.vue'
import { cards, enter, labels, mountOnForm, options, query } from './helpers'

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

beforeEach(() => {
  document.body.innerHTML = ''
  vi.mocked(getJson).mockReset().mockResolvedValue(subject)
})

const mountIt = (errors: Record<string, string> = {}) =>
  mountOnForm(AuthorityCreateInternal, { options, errors })

describe('AuthorityCreateInternal', () => {
  it('has the key, the issuer, the subject and the OCSP address', () => {
    mountIt()
    expect(cards()).toEqual(['Key', 'General'])
    expect(labels()).toEqual([
      'Key type',
      'Digest Algorithm',
      'Issuer',
      'Lifetime (days)',
      'Country Code',
      'State or Province',
      'City',
      'Organization',
      'Organizational Unit',
      'Email Address',
      'Common Name',
      'OCSP uri',
    ])
  })

  it('edits the form it is given', async () => {
    const { form } = mountIt()
    await enter('authority-key_type', 'prime256v1')
    await enter('authority-commonname', 'Sub CA')
    await enter('authority-ocsp_uri', 'http://ocsp.example.org')
    expect(form).toMatchObject({
      key_type: 'prime256v1',
      commonname: 'Sub CA',
      ocsp_uri: 'http://ocsp.example.org',
    })
  })

  it('asks nothing when it opens', async () => {
    mountIt()
    await flushPromises()
    expect(getJson).not.toHaveBeenCalled()
  })

  describe('choosing an issuer', () => {
    it('fills in its subject, but not the common name', async () => {
      const { form } = mountIt()
      await enter('authority-commonname', 'Sub CA')
      await enter('authority-caref', 'lab')

      expect(getJson).toHaveBeenCalledExactlyOnceWith('/trust/ca/ca_info/{caref}', { caref: 'lab' })
      expect(form).toMatchObject({
        caref: 'lab',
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
      vi.mocked(getJson).mockResolvedValue({ city: 'Utrecht' })
      const { form } = mountIt()
      await enter('authority-state', 'Zuid')
      await enter('authority-caref', 'lab')
      expect(form).toMatchObject({ city: 'Utrecht', state: 'Zuid', country: 'NL' })
    })

    it('leaves a country that is not one of the choices', async () => {
      vi.mocked(getJson).mockResolvedValue({ country: 'XX', city: 'Utrecht' })
      const { form } = mountIt()
      await enter('authority-caref', 'lab')
      expect(form).toMatchObject({ country: 'NL', city: 'Utrecht' })
    })

    it('fills in nothing for self-signed', async () => {
      const { form } = mountIt()
      await enter('authority-caref', 'lab')
      await enter('authority-state', 'Mine')
      await enter('authority-caref', '')
      expect(form.state).toBe('Mine')
    })

    it('uses the answer to the last choice only', async () => {
      let resolveFirst!: (value: unknown) => void
      vi.mocked(getJson).mockImplementationOnce(
        () => new Promise((resolve) => (resolveFirst = resolve))
      )
      const { form } = mountIt()
      await enter('authority-caref', 'lab')
      vi.mocked(getJson).mockResolvedValue({ city: 'Second' })
      await enter('authority-caref', 'other')
      resolveFirst({ city: 'First' })
      await flushPromises()
      expect(form.city).toBe('Second')
    })

    it('does not touch a form that has gone', async () => {
      let resolve!: (value: unknown) => void
      vi.mocked(getJson).mockImplementationOnce(() => new Promise((r) => (resolve = r)))
      const { form, wrapper } = mountIt()
      await enter('authority-caref', 'lab')
      wrapper.unmount()
      resolve({ city: 'Late' })
      await flushPromises()
      expect(form.city).toBe('')
    })
  })

  it('ties a message to its field', () => {
    mountIt({ lifetime: 'Not a number.' })
    const input = query('#authority-lifetime')!
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(input.getAttribute('aria-describedby')).toBe('authority-lifetime-error')
    expect(query('#authority-lifetime-error')?.textContent?.trim()).toBe('Not a number.')
  })
})
