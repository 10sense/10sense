import { defineModel, option, text } from '@/lib/model/schema'

// The records of the Certificates page as the models store them
// (models/OPNsense/Trust/Ca.xml and Cert.xml), each in the order of its drawer.

/**
 * An authority that exists. Only the description and the serial are written:
 * the rest is read from its certificate, and shown. `has_key` and `info` are
 * not the model's: the store adds them to the answer, from the key that is
 * stored and openssl's account of the certificate.
 */
export const authorityModel = defineModel({
  descr: text(),
  serial: text(),
  caref: option({ readonly: true }),
  key_type: option({ readonly: true }),
  digest: option({ readonly: true }),
  country: option({ readonly: true }),
  state: text({ readonly: true }),
  city: text({ readonly: true }),
  organization: text({ readonly: true }),
  organizationalunit: text({ readonly: true }),
  email: text({ readonly: true }),
  commonname: text({ readonly: true }),
  ocsp_uri: text({ readonly: true }),
  /** The certificate's own subject, as `/C=NL/CN=...`. */
  name: text({ readonly: true }),
  /** The certificate, in PEM. */
  crt_payload: text({ readonly: true }),
  /** Resources that refer to the authority. */
  refcount: text({ readonly: true }),
  /** Seconds since the epoch. */
  valid_from: text({ readonly: true }),
  valid_to: text({ readonly: true }),
  /** '1' when a private key is stored on the firewall; the key itself is never read here. */
  has_key: text({ readonly: true }),
  /** openssl's account of the certificate; '' when there is none. */
  info: text({ readonly: true }),
})

/**
 * A new authority. A method uses some of the fields, and the store sends
 * those: changing the method keeps what was typed in the others.
 *
 * `prv_payload` is a private key. It lives in the drawer's draft and goes to
 * the firewall with a save, never to the live check.
 */
export const newAuthorityModel = defineModel({
  action: option(),
  descr: text(),
  key_type: option(),
  digest: option(),
  caref: option(),
  lifetime: text(),
  country: option(),
  state: text(),
  city: text(),
  organization: text(),
  organizationalunit: text(),
  email: text(),
  commonname: text(),
  ocsp_uri: text(),
  /** The certificate to import, in PEM. */
  crt_payload: text(),
  /** The private key to import, in PEM. */
  prv_payload: text(),
})

/**
 * A certificate that exists. Only the description is written: the rest is read
 * from the certificate, and shown. `has_key`, `key_encrypted` and `info` are not
 * the model's: the store adds them to the answer, from the key that is stored
 * and openssl's account of the certificate.
 */
export const certificateModel = defineModel({
  descr: text(),
  caref: option({ readonly: true }),
  cert_type: option({ readonly: true }),
  digest: option({ readonly: true }),
  country: option({ readonly: true }),
  /** The model's default lifetime, in days. */
  lifetime: text({ readonly: true }),
  state: text({ readonly: true }),
  city: text({ readonly: true }),
  organization: text({ readonly: true }),
  organizationalunit: text({ readonly: true }),
  email: text({ readonly: true }),
  commonname: text({ readonly: true }),
  /** The certificate's own subject, as `/C=NL/CN=...`. */
  name: text({ readonly: true }),
  altnames_dns: text({ readonly: true }),
  altnames_ip: text({ readonly: true }),
  altnames_uri: text({ readonly: true }),
  altnames_email: text({ readonly: true }),
  /** The certificate and the request, in PEM. */
  crt_payload: text({ readonly: true }),
  csr_payload: text({ readonly: true }),
  /** Seconds since the epoch. */
  valid_from: text({ readonly: true }),
  valid_to: text({ readonly: true }),
  /** '1' when something other than a user refers to it. */
  in_use: text({ readonly: true }),
  /** '1' when a private key is stored on the firewall; the key itself is never read here. */
  has_key: text({ readonly: true }),
  /** '1' when that key has a passphrase. */
  key_encrypted: text({ readonly: true }),
  /** openssl's account of the certificate or request; '' when there is none. */
  info: text({ readonly: true }),
})

/**
 * A new certificate. A method uses some of the fields, and the store sends
 * those: changing the method keeps what was typed in the others.
 *
 * `prv_payload` is a private key. It lives in the drawer's draft and goes to
 * the firewall with a save, never to the live check.
 */
export const newCertificateModel = defineModel({
  action: option(),
  descr: text(),
  cert_type: option(),
  private_key_location: option(),
  key_type: option(),
  digest: option(),
  caref: option(),
  lifetime: text(),
  country: option(),
  state: text(),
  city: text(),
  organization: text(),
  organizationalunit: text(),
  email: text(),
  commonname: text(),
  ocsp_uri: text(),
  altnames_dns: text(),
  altnames_ip: text(),
  altnames_uri: text(),
  altnames_email: text(),
  /** The certificate to import, in PEM. */
  crt_payload: text(),
  /** The request to sign, in PEM. */
  csr_payload: text(),
  /** The private key to import, in PEM. */
  prv_payload: text(),
})
