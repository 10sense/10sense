import { z } from 'zod'
import { OptionListSchema } from '../../common.dto'

/*
 * OPNsense\Auth\Api\UserController. These are plain objects on purpose: they
 * drop the fields that are not listed, some of which are secrets.
 */

/**
 * GET or POST /auth/user/search.
 *
 * Upstream bug: each row also has the user's password hash, OTP seed and API
 * keys with their hashed secrets.
 */
export const UserSearchSchema = z.object({
  rows: z.array(
    z.object({
      uuid: z.string(),
      name: z.string(),
      descr: z.string(),
      /** Group ids. */
      group_memberships: z.string(),
      /** Group names; left out when they equal the ids, as when there are none. */
      '%group_memberships': z.string().optional(),
    })
  ),
})

/** GET /auth/user/get[/{uuid}]. */
export const UserItemSchema = z.object({
  user: z.object({
    uid: z.string(),
    /** `system` or `user`. */
    scope: z.string(),
    disabled: z.string(),
    name: z.string(),
    descr: z.string(),
    email: z.string(),
    comment: z.string(),
    landing_page: z.string(),
    language: OptionListSchema,
    shell: OptionListSchema,
    /** MM/DD/YYYY, or empty. */
    expires: z.string(),
    group_memberships: OptionListSchema,
    priv: OptionListSchema,
    otp_seed: z.string(),
    authorizedkeys: z.string(),
  }),
})

/** GET /auth/user/new_otp_seed. */
export const NewOtpSeedSchema = z.object({ seed: z.string() })
