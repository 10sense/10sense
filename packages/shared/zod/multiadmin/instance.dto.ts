import { z } from 'zod'

// The multi-admin backend's API (apps/multiadmin), shared with the frontend.

/** A firewall's web address, stored as its origin so spellings compare equal. */
const UrlSchema = z
  .string()
  .trim()
  .min(1)
  .transform((value, ctx) => {
    try {
      const url = new URL(value)
      const http = url.protocol === 'http:' || url.protocol === 'https:'
      const bare = url.pathname === '/' && !url.search && !url.hash
      if (http && bare && !url.username && !url.password) return url.origin
    } catch {
      // Not a URL at all; reported below.
    }
    ctx.addIssue({ code: 'custom', message: 'url_invalid' })
    return z.NEVER
  })

const NameSchema = z.string().trim().min(1)

export const InstanceSchema = z.object({
  id: z.string(),
  name: z.string(),
  url: z.string(),
  enabled: z.boolean(),
})
export type Instance = z.infer<typeof InstanceSchema>

export const CredentialsSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('login'),
    username: z.string().min(1),
    password: z.string().min(1),
  }),
  z.object({
    kind: z.literal('key'),
    key: z.string().trim().min(1),
    secret: z.string().trim().min(1),
  }),
])
export type Credentials = z.infer<typeof CredentialsSchema>

export const InstanceCreateSchema = z.object({
  name: NameSchema,
  url: UrlSchema,
  enabled: z.boolean().default(true),
  credentials: CredentialsSchema,
})
export type InstanceCreate = z.input<typeof InstanceCreateSchema>

export const InstanceUpdateSchema = z.object({
  name: NameSchema.optional(),
  url: UrlSchema.optional(),
  enabled: z.boolean().optional(),
  credentials: CredentialsSchema.optional(),
})
export type InstanceUpdate = z.input<typeof InstanceUpdateSchema>

export const ConnectionTestSchema = z.object({
  /** Without `credentials`, this instance's stored key is tested. */
  id: z.string().optional(),
  url: UrlSchema,
  credentials: CredentialsSchema.optional(),
})
export type ConnectionTest = z.input<typeof ConnectionTestSchema>

export const InstanceStatusSchema = z.object({
  status: z.enum(['online', 'offline', 'key_rejected']),
})
export type InstanceStatus = z.infer<typeof InstanceStatusSchema>

export const ErrorCodeSchema = z.enum([
  // Input
  'required',
  'url_invalid',
  'name_taken',
  'url_taken',
  // Adoption
  'url_redirects',
  'login_rejected',
  'not_opnsense',
  'invalid_credentials',
  'csrf_failed',
  'password_change_required',
  'key_denied',
  'key_issue_failed',
  'key_rejected',
  'key_orphaned',
  'firewall_unreachable',
  // Proxy
  'instance_required',
  'instance_disabled',
  // General
  'instance_not_found',
  'forbidden',
  'internal',
])
export type ErrorCode = z.infer<typeof ErrorCodeSchema>

export const ErrorSchema = z.object({
  code: ErrorCodeSchema,
  errorMessage: z.string(),
  field: z.string().optional(),
  detail: z.string().optional(),
})
export type ApiError = z.infer<typeof ErrorSchema>
