import { z } from 'zod'

/**
 * `trust/settings/get` (OPNsense\Trust\Api\SettingsController), without the
 * nine model fields that the page leaves out. Parsing drops those.
 */
export const TrustSettingsSchema = z.object({
  trust: z.object({
    store_intermediate_certs: z.string(),
    fetch_crls: z.string(),
  }),
})
export type TrustSettings = z.infer<typeof TrustSettingsSchema>['trust']
