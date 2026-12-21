import { z } from 'zod'
import { OptionListSchema } from '../../common.dto'
import { GeneratedFileSchema } from './shared.dto'

// OPNsense\Trust\Api\CertController

const text = z.string().default('')

/**
 * A row of `trust/cert/search`. The firewall also sends the certificate and the
 * private key in clear (`prv`, `prv_payload`); the schema does not name them, so
 * parsing drops them and they never reach the store.
 */
export const CertificateSearchSchema = z.object({
  rows: z.array(
    z.object({
      uuid: z.string(),
      descr: z.string(),
      /** The subject's CN; empty when it has none. */
      commonname: text,
      /** The reference of the issuing authority; empty when there is none. */
      caref: text,
      /** Seconds since the epoch, as a string. */
      valid_to: text,
    })
  ),
})

/** `ca_list`: the authorities, to name the issuer of a row. */
export const CertificateIssuersSchema = z.object({
  rows: z.array(z.object({ caref: z.string(), descr: z.string() })).default([]),
})

/**
 * `trust/cert/get` and `get/{uuid}`: a blank record with the options for a new
 * certificate, or one that exists. The private key arrives in clear as
 * `prv_payload`: it is read only to tell that there is one, and is not part of
 * the result.
 */
export const CertificateItemSchema = z.object({
  cert: z
    .object({
      descr: text,
      caref: OptionListSchema.optional(),
      action: OptionListSchema.optional(),
      key_type: OptionListSchema.optional(),
      digest: OptionListSchema.optional(),
      cert_type: OptionListSchema.optional(),
      private_key_location: OptionListSchema.optional(),
      country: OptionListSchema.optional(),
      lifetime: text,
      state: text,
      city: text,
      organization: text,
      organizationalunit: text,
      email: text,
      commonname: text,
      /** The certificate's own subject, as `/C=NL/CN=...`. */
      name: z.string().optional(),
      ocsp_uri: text,
      altnames_dns: text,
      altnames_ip: text,
      altnames_uri: text,
      altnames_email: text,
      /** The certificate and the request: public. */
      crt_payload: text,
      csr_payload: text,
      prv_payload: text,
      valid_from: text,
      valid_to: text,
      /** "0" or "1": something other than a user refers to it. */
      in_use: text,
    })
    .transform(({ prv_payload, ...cert }) => ({
      ...cert,
      has_key: prv_payload.trim() !== '',
      // Either PEM form of a key with a passphrase; the key itself goes no further.
      key_encrypted: /ENCRYPTED/.test(prv_payload),
    })),
})

/**
 * The answer of `add`. `private_key` is there once, when the key is not kept on
 * the firewall: read it where it is saved, and nowhere else.
 */
export const CertificateAddSchema = z.looseObject({
  result: z.string(),
  private_key: z.string().optional(),
})

/** `generate_file`: a PKCS #12 archive comes as `payload_b64`. */
export const CertificateFileSchema = GeneratedFileSchema.extend({
  payload_b64: z.string().optional(),
})
