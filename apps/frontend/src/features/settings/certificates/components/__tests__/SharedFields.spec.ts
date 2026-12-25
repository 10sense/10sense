import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import KeyFields from '../KeyFields.vue'
import SigningFields from '../SigningFields.vue'
import SubjectInfo from '../SubjectInfo.vue'
import { info, labels, mountOnForm } from './helpers'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))

enableAutoUnmount(afterEach)

beforeEach(() => void (document.body.innerHTML = ''))

const base = 'settings.certificates.authorities' as const

describe('KeyFields', () => {
  it('is the key type and the digest, and nothing about who signs', async () => {
    await mountOnForm(KeyFields)
    expect(labels()).toEqual(['Key type*(required)', 'Digest algorithm*(required)'])
    expect(document.getElementById('authority-key_type')).not.toBeNull()
  })
})

describe('SigningFields', () => {
  it('is the issuer and the lifetime, and nothing about the key', async () => {
    await mountOnForm(SigningFields)
    expect(labels()).toEqual(['Issuer', 'Lifetime (days)*(required)'])
    expect(document.getElementById('authority-caref')).not.toBeNull()
    expect(document.getElementById('authority-lifetime')!.inputMode).toBe('numeric')
  })
})

describe('SubjectInfo', () => {
  const subject = {
    commonname: 'Web',
    country: 'NL',
    state: '',
    city: 'Utrecht',
    organization: '',
    organizationalunit: '',
    email: '',
  }

  it('shows the subject read-only, with what the caller adds', () => {
    mount(SubjectInfo, {
      props: { textBase: base, subject, extra: [['Alternative names', 'web.example.org']] },
      attachTo: document.body,
    })
    expect(document.querySelector('h2, legend')?.textContent?.trim()).toBe('Subject')
    expect(info()).toEqual([
      ['Common name', 'Web'],
      ['Country code', 'NL'],
      ['State or province', '–'],
      ['City', 'Utrecht'],
      ['Organization', '–'],
      ['Organizational unit', '–'],
      ['Email address', '–'],
      ['Alternative names', 'web.example.org'],
    ])
  })
})
