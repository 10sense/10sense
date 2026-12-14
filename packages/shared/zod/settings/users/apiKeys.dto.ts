import { z } from 'zod'

/*
 * The API key actions of OPNsense\Auth\Api\UserController. Plain objects, which
 * drop the fields that are not listed.
 */

/** GET or POST /auth/user/search_api_key: the keys of every user, without secrets. */
export const ApiKeySearchSchema = z.object({
  rows: z.array(
    z.object({
      /** The key in base64. */
      id: z.string(),
      username: z.string(),
      key: z.string(),
    })
  ),
})

/** POST /auth/user/add_api_key/{username}: the only answer that has the secret. */
export const ApiKeyCreatedSchema = z.discriminatedUnion('result', [
  z.object({
    result: z.literal('ok'),
    /** The firewall's, with its domain. */
    hostname: z.string(),
    key: z.string().min(1),
    secret: z.string().min(1),
  }),
  z.object({ result: z.literal('failed') }),
])
