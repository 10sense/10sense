import { z } from 'zod'
import { OptionListSchema } from '../../common.dto'

// OPNsense\Trust\Api\CaController

const text = z.string().default('')

/** The key's text when the firewall sends it: read to tell that there is one, then dropped. */
const keyText = z.unknown().optional()

/**
 * A row of `trust/ca/search`. The firewall also sends the certificate and the
 * private key in clear (`prv`, `prv_payload`). They are read only to tell that a key is stored, and are not part of
 * the result: they never reach the store.
 */
export const AuthoritySearchSchema = z.object({
  rows: z.array(
    z
      .object({
        uuid: z.string(),
        descr: z.string(),
        /** The subject's CN; empty when it has none. */
        commonname: text,
        refid: text,
        /** The reference of the issuing authority; empty when there is none. */
        caref: text,
        /** Seconds since the epoch, as a string. */
        valid_to: text,
        refcount: text,
        prv: keyText,
        prv_payload: keyText,
      })
      .transform(({ prv, prv_payload, ...row }) => ({
        ...row,
        has_key: [prv, prv_payload].some((key) => typeof key === 'string' && key.trim() !== ''),
      }))
  ),
})

/**
 * `trust/ca/get` and `get/{uuid}`: a blank record with the options for a new
 * authority, or one that exists. The private key arrives in clear as
 * `prv_payload`: it is read only to tell that there is one, and is not part of
 * the result.
 */
export const AuthorityItemSchema = z.object({
  ca: z
    .object({
      descr: text,
      serial: text,
      action: OptionListSchema.optional(),
      caref: OptionListSchema.optional(),
      key_type: OptionListSchema.optional(),
      digest: OptionListSchema.optional(),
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
      /** The certificate: public. */
      crt_payload: text,
      prv_payload: text,
      /** Resources that refer to the authority. */
      refcount: text,
      valid_from: text,
      valid_to: text,
    })
    .transform(({ prv_payload, ...ca }) => ({ ...ca, has_key: prv_payload.trim() !== '' })),
})
