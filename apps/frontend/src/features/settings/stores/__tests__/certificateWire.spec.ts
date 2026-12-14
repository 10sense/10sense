import { describe, expect, it } from 'vitest'
import {
  createWire,
  descriptionWire,
  reissueOffer,
  type CertificateNewForm,
  type ReissueContent,
} from '../certificates/certificateWire'

const form = (over: Partial<CertificateNewForm> = {}): CertificateNewForm => ({
  action: 'internal',
  descr: 'Sample',
  cert_type: 'server_cert',
  private_key_location: 'firewall',
  key_type: '2048',
  digest: 'sha256',
  caref: 'lab',
  lifetime: '397',
  country: 'NL',
  state: 'S',
  city: 'C',
  organization: 'O',
  organizationalunit: 'OU',
  email: 'a@b.example',
  commonname: 'fw',
  ocsp_uri: 'http://ocsp.example',
  altnames_dns: 'fw',
  altnames_ip: '10.0.0.1',
  altnames_uri: '',
  altnames_email: '',
  crt_payload: 'CRT',
  csr_payload: 'CSR',
  prv_payload: 'PRV',
  ...over,
})

describe('what creating a certificate posts, per method', () => {
  it('internal: key, issuer, subject, OCSP address and names', () => {
    expect(createWire(form({ action: 'internal' }))).toEqual({
      action: 'internal',
      descr: 'Sample',
      cert_type: 'server_cert',
      private_key_location: 'firewall',
      key_type: '2048',
      digest: 'sha256',
      caref: 'lab',
      lifetime: '397',
      country: 'NL',
      state: 'S',
      city: 'C',
      organization: 'O',
      organizationalunit: 'OU',
      email: 'a@b.example',
      commonname: 'fw',
      ocsp_uri: 'http://ocsp.example',
      altnames_dns: 'fw',
      altnames_ip: '10.0.0.1',
      altnames_uri: '',
      altnames_email: '',
    })
  })

  it('external: a key, a subject and names, and nothing about signing', () => {
    expect(createWire(form({ action: 'external' }))).toEqual({
      action: 'external',
      descr: 'Sample',
      key_type: '2048',
      digest: 'sha256',
      country: 'NL',
      state: 'S',
      city: 'C',
      organization: 'O',
      organizationalunit: 'OU',
      email: 'a@b.example',
      commonname: 'fw',
      altnames_dns: 'fw',
      altnames_ip: '10.0.0.1',
      altnames_uri: '',
      altnames_email: '',
    })
  })

  it('sign_csr: the request, the issuer and the names, but no subject and no key type', () => {
    expect(createWire(form({ action: 'sign_csr' }))).toEqual({
      action: 'sign_csr',
      descr: 'Sample',
      cert_type: 'server_cert',
      digest: 'sha256',
      caref: 'lab',
      lifetime: '397',
      csr_payload: 'CSR',
      altnames_dns: 'fw',
      altnames_ip: '10.0.0.1',
      altnames_uri: '',
      altnames_email: '',
    })
  })

  it('import: the certificate and the key', () => {
    expect(createWire(form({ action: 'import' }))).toEqual({
      action: 'import',
      descr: 'Sample',
      crt_payload: 'CRT',
      prv_payload: 'PRV',
    })
  })

  it('never sends import_csr or manual, which only work on a record that exists', () => {
    for (const action of ['internal', 'external', 'import', 'sign_csr'] as const) {
      expect(['import_csr', 'manual', 'reissue']).not.toContain(createWire(form({ action })).action)
    }
  })
})

describe('what saving a description posts, per kind of record', () => {
  // The default of a loaded record is what its content says (CertificatesField), so
  // a body without `action` would reissue, sign or create. Each kind posts one that does neither.
  it('a certificate, whether or not it has a key or a request: import, which changes nothing', () => {
    expect(descriptionWire({ hasCertificate: true, certType: 'server_cert' }, 'New')).toEqual({
      action: 'import',
      descr: 'New',
    })
  })

  it('a record without a certificate (a pending request, a key): manual, which stores nothing', () => {
    expect(descriptionWire({ hasCertificate: false, certType: 'usr_cert' }, 'New')).toEqual({
      action: 'manual',
      descr: 'New',
    })
  })

  it('never reissue, sign_csr, internal, external or import_csr', () => {
    for (const hasCertificate of [true, false]) {
      for (const certType of ['', 'usr_cert']) {
        const { action } = descriptionWire({ hasCertificate, certType }, 'x')
        expect(['reissue', 'sign_csr', 'internal', 'external', 'import_csr']).not.toContain(action)
      }
    }
  })

  it('posts a valid purpose when the certificate has none, as the firewall validates the loaded one', () => {
    expect(descriptionWire({ hasCertificate: true, certType: '' }, 'New')).toEqual({
      action: 'import',
      descr: 'New',
      cert_type: 'usr_cert',
    })
  })

  it('posts nothing but the action, the description and that purpose', () => {
    const body = descriptionWire({ hasCertificate: true, certType: 'server_cert' }, 'New')
    expect(Object.keys(body).sort()).toEqual(['action', 'descr'])
  })
})

describe('reissuing', () => {
  const content = (over: Partial<ReissueContent> = {}): ReissueContent => ({
    hasCertificate: true,
    hasKey: true,
    issuer: 'lab',
    certType: 'server_cert',
    digest: 'sha384',
    country: 'NL',
    keyEncrypted: false,
    subjectComplete: true,
    lifetimeDays: 365,
    defaultLifetime: '397',
    ...over,
  })

  it('posts the purpose, the lifetime and the digest of the record, explicitly', () => {
    expect(reissueOffer(content())).toEqual({
      available: true,
      wire: { action: 'reissue', cert_type: 'server_cert', lifetime: '365', digest: 'sha384' },
    })
  })

  it('falls back to the model lifetime only when the dates are unknown', () => {
    expect(reissueOffer(content({ lifetimeDays: null }))).toMatchObject({
      wire: { lifetime: '397' },
    })
  })

  it.each([
    ['no_key', { hasKey: false }],
    ['no_key', { hasCertificate: false }],
    ['no_issuer', { issuer: '' }],
    ['unknown_purpose', { certType: '' }],
    ['unknown_purpose', { digest: '' }],
    ['encrypted_key', { keyEncrypted: true }],
    ['subject', { subjectComplete: false }],
    ['no_country', { country: '' }],
  ] as const)('is not offered: %s', (reason, over) => {
    expect(reissueOffer(content(over))).toEqual({ available: false, reason })
  })
})
