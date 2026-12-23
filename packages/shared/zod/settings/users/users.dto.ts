import { z } from 'zod'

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

/** GET /auth/user/new_otp_seed. */
export const NewOtpSeedSchema = z.object({
  seed: z.string(),
  /** The seed's `otpauth://` address, with `|USER|` for the username. */
  otp_uri_template: z.string(),
})
