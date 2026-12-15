import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { getJson } from '@/lib/api'
import AuthorityCreateOcsp from '../AuthorityCreateOcsp.vue'
import { cards, enter, labels, mountOnForm, options, query } from './helpers'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))

enableAutoUnmount(afterEach)

beforeEach(() => {
  document.body.innerHTML = ''
  vi.mocked(getJson).mockReset().mockResolvedValue({ city: 'Berlin', ocsp_uri: 'http://x' })
})

describe('AuthorityCreateOcsp', () => {
  it('is the key and the subject, with no OCSP address of its own', () => {
    mountOnForm(AuthorityCreateOcsp, { options, errors: {} })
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
    ])
  })

  it('edits the form it is given, and fills in the subject of an issuer', async () => {
    const { form } = mountOnForm(AuthorityCreateOcsp, { options, errors: {} })
    await enter('authority-digest', 'sha384')
    await enter('authority-caref', 'lab')
    await flushPromises()
    expect(form).toMatchObject({ digest: 'sha384', caref: 'lab', city: 'Berlin' })
  })

  it('ties a message to its field', () => {
    mountOnForm(AuthorityCreateOcsp, { options, errors: { commonname: 'Too long.' } })
    expect(query('#authority-commonname')!.getAttribute('aria-invalid')).toBe('true')
    expect(query('#authority-commonname-error')?.textContent?.trim()).toBe('Too long.')
  })
})
