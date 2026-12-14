import { z } from 'zod'

// Answers that OPNsense\Trust\Api\CaController and CertController have in common.

/** `raw_dump/{uuid}`: openssl's text, or `[]` when there is nothing to dump. */
export const CertificateDumpSchema = z.union([
  z.array(z.unknown()),
  z.object({ stdout: z.string().optional() }),
])

/**
 * `generate_file/{uuid}/{type}`. For `prv` the payload is the private key: read
 * it where it is saved, and nowhere else.
 */
export const GeneratedFileSchema = z.object({
  status: z.string(),
  descr: z.string().optional(),
  payload: z.string().optional(),
  error: z.string().optional(),
})

/** `ca_info/{caref}`: the subject of an authority, or `[]` when it is not known. */
export const IssuerSubjectSchema = z.union([
  z.array(z.unknown()),
  z.object({
    country: z.string().optional(),
    state: z.string().optional(),
    city: z.string().optional(),
    organization: z.string().optional(),
    email: z.string().optional(),
    ocsp_uri: z.string().optional(),
  }),
])
