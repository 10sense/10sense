import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { postJson } from '@/lib/api'
import AuthorityCreateOcsp from '../AuthorityCreateOcsp.vue'
import { cards, enter, labels, mountOnForm, query } from './helpers'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))

enableAutoUnmount(afterEach)

beforeEach(() => void (document.body.innerHTML = ''))

const issuer = { city: 'Berlin', ocsp_uri: 'http://x' }

describe('AuthorityCreateOcsp', () => {
  it('is the key and the subject, with no OCSP address of its own', async () => {
    await mountOnForm(AuthorityCreateOcsp, issuer)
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
    ])
  })

  it('edits the form it is given, and fills in the subject of an issuer', async () => {
    const { form } = await mountOnForm(AuthorityCreateOcsp, issuer)
    await enter('authority-digest', 'sha384')
    await enter('authority-caref', '6b17224b09bf4')
    await flushPromises()
    expect(form.draft).toMatchObject({
      digest: 'sha384',
      caref: '6b17224b09bf4',
      city: 'Berlin',
    })
  })

  it('ties a message of the firewall to its field', async () => {
    await mountOnForm(AuthorityCreateOcsp)
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'ca.commonname': 'Too long.' },
    })
    await enter('authority-commonname', 'x')
    await vi.waitFor(() =>
      expect(query('#authority-commonname')!.getAttribute('aria-invalid')).toBe('true')
    )
    expect(query('#authority-commonname-error')?.textContent?.trim()).toBe('Too long.')
  })
})
