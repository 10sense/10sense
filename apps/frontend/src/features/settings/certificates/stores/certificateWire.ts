import type { ModelValuesOf } from '@/lib/model/schema'
import type { certificateModel, newCertificateModel } from '../models'
import { epochOf, isSubjectComplete, subjectOf } from './subject'

// What `trust/cert/add` and `set` are sent. Pure, so that what each case posts
// can be pinned by a spec: a wrong `action` here reissues or creates a certificate.

/** How the firewall makes a new certificate. `import_csr` and `manual` only work on a record that exists. */
export type CertificateMethod = 'internal' | 'external' | 'import' | 'sign_csr'

/** The methods, in the order the select shows them. */
export const certificateMethods: CertificateMethod[] = [
  'internal',
  'external',
  'import',
  'sign_csr',
]

/** The fields of the create drawer, as it holds them. */
export type CertificateNewForm = ModelValuesOf<typeof newCertificateModel>

type AltNamesForm = Pick<
  CertificateNewForm,
  'altnames_dns' | 'altnames_ip' | 'altnames_uri' | 'altnames_email'
>

const subject = (form: CertificateNewForm) => ({
  country: form.country,
  state: form.state,
  city: form.city,
  organization: form.organization,
  organizationalunit: form.organizationalunit,
  email: form.email,
  commonname: form.commonname,
})

const altNames = (form: CertificateNewForm): AltNamesForm => ({
  altnames_dns: form.altnames_dns,
  altnames_ip: form.altnames_ip,
  altnames_uri: form.altnames_uri,
  altnames_email: form.altnames_email,
})

/** The firewall makes the key and the certificate (CertController.php:83). */
const internalWire = (form: CertificateNewForm) => ({
  action: form.action,
  descr: form.descr,
  cert_type: form.cert_type,
  private_key_location: form.private_key_location,
  key_type: form.key_type,
  digest: form.digest,
  caref: form.caref,
  lifetime: form.lifetime,
  ...subject(form),
  ocsp_uri: form.ocsp_uri,
  ...altNames(form),
})

/**
 * The firewall makes a key and a request, to be signed elsewhere
 * (CertController.php:106). Whoever signs and the lifetime do not matter to a
 * request, the purpose is fixed (`v3_req`) and the key stays on the firewall.
 */
const externalWire = (form: CertificateNewForm) => ({
  action: form.action,
  descr: form.descr,
  key_type: form.key_type,
  digest: form.digest,
  ...subject(form),
  ...altNames(form),
})

/**
 * Signs a request with an authority of the firewall (CertController.php:152).
 * The subject is the request's own, and the key type does not matter to a
 * signature.
 */
const signCsrWire = (form: CertificateNewForm) => ({
  action: form.action,
  descr: form.descr,
  cert_type: form.cert_type,
  digest: form.digest,
  caref: form.caref,
  lifetime: form.lifetime,
  csr_payload: form.csr_payload,
  ...altNames(form),
})

/** Keeps a certificate, and its key when there is one (CertController.php:123). */
const importWire = (form: CertificateNewForm) => ({
  action: form.action,
  descr: form.descr,
  crt_payload: form.crt_payload,
  prv_payload: form.prv_payload,
})

/** The fields of the chosen method, and no others. */
export function createWire(form: CertificateNewForm): Record<string, string> {
  switch (form.action) {
    case 'internal':
      return internalWire(form)
    case 'external':
      return externalWire(form)
    case 'sign_csr':
      return signCsrWire(form)
    default:
      return importWire(form)
  }
}

/** What a saved record holds that decides what a save may safely do. */
export interface RecordContent {
  /** It has a certificate. */
  hasCertificate: boolean
  /** The purpose that the firewall read from the certificate; '' when it found none. */
  certType: string
}

/**
 * What saving the description of a record posts.
 *
 * Upstream gives a loaded record the `action` of what it holds, and an update
 * that does not post one runs that (CertificatesField.php:178-187), so the
 * description alone would redo the record's work. Every action runs in
 * CertController::setBaseHook, which also runs for a record that no longer
 * exists, as `set` creates what it does not know. Per kind of record:
 *
 * Files: F = CertificatesField.php, C = CertController.php (both in
 * mvc/app/models/OPNsense/Trust/FieldTypes and mvc/app/controllers/OPNsense/Trust/Api).
 *
 * | Record | Loaded `action` | Posting only the description | Posted instead |
 * | -- | -- | -- | -- |
 * | certificate and key | reissue (F:184) | reissues: a new certificate (C:169) | `import`: re-reads the certificate and the key, changes neither (C:123-136) |
 * | certificate issued from a signed request, no key | sign_csr (F:182) | signs the request again (C:152) | `import` |
 * | certificate, request and key (signed elsewhere) | import_csr (F:180) | verifies the certificate against the trust store, fails when it cannot (C:137) | `import` |
 * | certificate only | manual (F:186) | harmless (C:186) | `import`: and it refuses a vanished record |
 * | request and key, no certificate | import_csr (F:180) | always fails: there is no certificate (C:137-149) | `manual`: stores nothing (C:186-190) |
 * | request only | sign_csr (F:182) | signs it again (C:152) | `manual` |
 * | key only, or nothing | none: keeps the model default `internal` (Cert.xml) | makes a new key and certificate (C:83) | `manual` |
 * | a record that is gone | `set` creates it, as `internal` | makes a certificate | `import` fails with "Invalid X509 certificate" (C:124) and saves nothing; `manual` would store an empty record, so the store looks first (`certificates.ts`) |
 *
 * `import` needs a key that has no passphrase: with one, upstream refuses to
 * save (:129). `manual` is not safe for a record with a certificate only in
 * that it would not notice a vanished record, so it is never used for one.
 *
 * Upstream also validates the record's `cert_type` as loaded, which is blank
 * for a certificate without a recognised purpose: then a valid one is posted
 * (no action looks at it). Neither the key, the subject nor the dates are
 * posted.
 */
export function descriptionWire(record: RecordContent, descr: string): Record<string, string> {
  return {
    action: record.hasCertificate ? 'import' : 'manual',
    descr,
    ...(record.certType === '' && { cert_type: 'usr_cert' }),
  }
}

/** What reissuing needs, as the record's own values. */
export interface ReissueContent {
  hasCertificate: boolean
  hasKey: boolean
  /** The reference of the issuing authority; '' for self-signed. */
  issuer: string
  certType: string
  digest: string
  /** The country of the certificate's subject; '' when it has none that the firewall can write back. */
  country: string
  /** The stored key is protected by a passphrase. */
  keyEncrypted: boolean
  /** The subject holds only what the form's fields can write back (`isSubjectComplete`). */
  subjectComplete: boolean
  /** Days between the certificate's dates; null when it has none. */
  lifetimeDays: number | null
  /** The model's default lifetime. */
  defaultLifetime: string
}

const DAY = 86_400

/** Whole days between two dates; null when either is missing. */
function daysBetween(from: number | null, to: number | null): number | null {
  if (from === null || to === null || to <= from) return null
  return Math.ceil((to - from) / DAY)
}

/** Why a certificate cannot be reissued. */
export type ReissueRefusal =
  | 'no_key'
  | 'no_issuer'
  | 'unknown_purpose'
  | 'encrypted_key'
  | 'subject'
  | 'no_country'

export type ReissueOffer =
  | { available: true; wire: Record<string, string> }
  | { available: false; reason: ReissueRefusal }

/**
 * Reissues a certificate with its key (CertController.php:169): a new one with
 * the same subject, alternative names and key, replacing the old.
 *
 * Offered only when upstream can do it, in this order of reasons:
 * - it has a key on the firewall, and a certificate to copy;
 * - it has an issuer: self-signed ones fail with "missing CA key" (Store.php:156);
 * - its purpose is known: the form's value is blank otherwise (Store.php:401);
 * - its key has no passphrase: upstream could not use it;
 * - its subject is what the seven fields hold (`dn()` writes nothing else);
 * - its subject has a country that upstream lists: the model gives every record
 *   the country NL, and `dn()` would add that to the new certificate's subject.
 *
 * `cert_type`, `lifetime` and `digest` are posted explicitly, as the record's
 * own: the model would otherwise answer 397 days, and a blank or default
 * purpose and digest. The lifetime is the old certificate's span.
 */
export function reissueOffer(record: ReissueContent): ReissueOffer {
  if (!record.hasKey || !record.hasCertificate) return { available: false, reason: 'no_key' }
  if (record.issuer === '') return { available: false, reason: 'no_issuer' }
  if (record.certType === '' || record.digest === '')
    return { available: false, reason: 'unknown_purpose' }
  // `openssl_csr_new` cannot read it and would make a new key.
  if (record.keyEncrypted) return { available: false, reason: 'encrypted_key' }
  if (!record.subjectComplete) return { available: false, reason: 'subject' }
  if (record.country === '') return { available: false, reason: 'no_country' }
  return {
    available: true,
    wire: {
      action: 'reissue',
      cert_type: record.certType,
      lifetime: String(record.lifetimeDays ?? record.defaultLifetime),
      digest: record.digest,
    },
  }
}

/** What reissuing a certificate that exists needs, read from the drawer's record. */
export function reissueOffered(record: ModelValuesOf<typeof certificateModel>): ReissueOffer {
  return reissueOffer({
    hasCertificate: record.crt_payload.trim() !== '',
    hasKey: record.has_key === '1',
    issuer: record.caref,
    certType: record.cert_type,
    digest: record.digest,
    country: subjectOf(record).country,
    keyEncrypted: record.key_encrypted === '1',
    subjectComplete: isSubjectComplete(record.name || undefined),
    lifetimeDays: daysBetween(epochOf(record.valid_from), epochOf(record.valid_to)),
    defaultLifetime: record.lifetime,
  })
}
