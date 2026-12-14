import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount } from '@vue/test-utils'
import AuthorityCreateImport from '../AuthorityCreateImport.vue'
import { cards, enter, labels, mountOnForm, query } from './helpers'

enableAutoUnmount(afterEach)

beforeEach(() => void (document.body.innerHTML = ''))

describe('AuthorityCreateImport', () => {
  it('is the certificate and the private key, and no subject', () => {
    mountOnForm(AuthorityCreateImport, { errors: {} })
    expect(cards()).toEqual(['Certificate (PEM format)'])
    expect(labels()).toEqual(['Certificate data', 'Private key data'])
  })

  it('edits the form it is given', async () => {
    const { form } = mountOnForm(AuthorityCreateImport, { errors: {} })
    await enter('authority-crt_payload', '-----BEGIN CERTIFICATE-----')
    await enter('authority-prv_payload', 'KEY')
    expect(form).toMatchObject({ crt_payload: '-----BEGIN CERTIFICATE-----', prv_payload: 'KEY' })
  })

  it('tells the browser not to fill in or check the private key', () => {
    mountOnForm(AuthorityCreateImport, { errors: {} })
    const key = query<HTMLTextAreaElement>('#authority-prv_payload')!
    expect(key.getAttribute('autocomplete')).toBe('off')
    expect(key.getAttribute('spellcheck')).toBe('false')
  })

  it('ties a message to its field', () => {
    mountOnForm(AuthorityCreateImport, { errors: { crt_payload: 'No certificate.' } })
    const field = query('#authority-crt_payload')!
    expect(field.getAttribute('aria-invalid')).toBe('true')
    expect(field.getAttribute('aria-describedby')).toBe('authority-crt_payload-error')
    expect(query('#authority-crt_payload-error')?.textContent?.trim()).toBe('No certificate.')
  })
})
