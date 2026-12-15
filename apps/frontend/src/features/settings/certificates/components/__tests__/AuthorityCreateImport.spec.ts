import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount } from '@vue/test-utils'
import { postJson } from '@/lib/api'
import AuthorityCreateImport from '../AuthorityCreateImport.vue'
import { cards, enter, labels, mountOnForm, query } from './helpers'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))

enableAutoUnmount(afterEach)

beforeEach(() => void (document.body.innerHTML = ''))

describe('AuthorityCreateImport', () => {
  it('is the certificate and the private key, and no subject', async () => {
    await mountOnForm(AuthorityCreateImport)
    expect(cards()).toEqual(['Certificate (PEM format)'])
    expect(labels()).toEqual(['Certificate data', 'Private key data'])
  })

  it('edits the form it is given', async () => {
    const { form } = await mountOnForm(AuthorityCreateImport)
    await enter('authority-crt_payload', '-----BEGIN CERTIFICATE-----')
    await enter('authority-prv_payload', 'KEY')
    expect(form.draft).toMatchObject({
      crt_payload: '-----BEGIN CERTIFICATE-----',
      prv_payload: 'KEY',
    })
  })

  it('tells the browser not to fill in or check the private key', async () => {
    await mountOnForm(AuthorityCreateImport)
    const key = query<HTMLTextAreaElement>('#authority-prv_payload')!
    expect(key.getAttribute('autocomplete')).toBe('off')
    expect(key.getAttribute('spellcheck')).toBe('false')
  })

  it('ties a message of the firewall to its field', async () => {
    await mountOnForm(AuthorityCreateImport)
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'ca.crt_payload': 'No certificate.' },
    })
    await enter('authority-crt_payload', 'x')
    await vi.waitFor(() =>
      expect(query('#authority-crt_payload')!.getAttribute('aria-invalid')).toBe('true')
    )
    const field = query('#authority-crt_payload')!
    expect(field.getAttribute('aria-describedby')).toBe('authority-crt_payload-error')
    expect(query('#authority-crt_payload-error')?.textContent?.trim()).toBe('No certificate.')
  })
})
