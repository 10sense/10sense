import { z } from 'zod'

// OPNsense\Trust\Api\CrlController

/**
 * An option list as this controller writes it: `selected` is the string "0" or
 * "1" (captured), not the number that model fields give. PHP encodes a list
 * with no entries, or with the keys 0..n, as a JSON array.
 */
const ReasonListSchema = z.preprocess(
  (value) => (Array.isArray(value) ? { ...value } : value),
  z.record(
    z.string(),
    z.looseObject({
      value: z.string(),
      selected: z.union([z.string(), z.number(), z.boolean()]),
    })
  )
)

/** One row per authority; `crl_descr` is there only when the authority has a list. */
export const CrlSearchSchema = z.object({
  rows: z.array(
    z.object({ refid: z.string(), descr: z.string(), crl_descr: z.string().optional() })
  ),
})

/**
 * `get/{caref}`. For an authority that does not exist the firewall answers
 * `{caref: '', descr: ''}`, so `crl` is optional. `text` is there only when the
 * authority has a list. Upstream's `revoked_reason_<n>` lists hold every
 * certificate of the authority; the selected ones are revoked for reason n.
 */
export const CrlItemSchema = z.object({
  crl: z
    .object({
      caref: z.string(),
      descr: z.string(),
      serial: z.string(),
      lifetime: z.string(),
      crlmethod: ReasonListSchema,
      text: z.string().optional(),
      revoked_reason_0: ReasonListSchema,
      revoked_reason_1: ReasonListSchema,
      revoked_reason_2: ReasonListSchema,
      revoked_reason_3: ReasonListSchema,
      revoked_reason_4: ReasonListSchema,
      revoked_reason_5: ReasonListSchema,
      revoked_reason_6: ReasonListSchema,
    })
    .optional(),
})

/** `get_ocsp_info_data/{caref}`: the lines of an OCSP index file. */
export const OcspIndexSchema = z.object({ payload: z.string() })

/**
 * The answer of `set` and `del`: `status`, not `result`. `set` also answers
 * `{status: 'failed'}` with no validations, when it was not a POST.
 */
export const CrlStatusSchema = z.object({
  status: z.string(),
  validations: z.record(z.string(), z.union([z.string(), z.array(z.string())])).optional(),
})
