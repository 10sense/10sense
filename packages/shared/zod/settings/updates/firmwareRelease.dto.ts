import { z } from 'zod'

/**
 * `/tensense/firmware/release` of the os-10sense plugin, which is not in the spec:
 * - `fetched`: the firewall fetched its release list now.
 * - `fresh`: it did so less than 6 hours ago, and sent nothing.
 * - `busy`: another refresh, or a firmware job, is running.
 * - `failed`: the fetch failed.
 *
 * `latest` is the list's newest release of the installed series, or the installed
 * version; absent when the firewall could not tell.
 */
export const ReleaseRefreshSchema = z.object({
  result: z.enum(['fetched', 'fresh', 'busy', 'failed']),
  latest: z.string().optional(),
})
export type ReleaseRefresh = z.infer<typeof ReleaseRefreshSchema>
