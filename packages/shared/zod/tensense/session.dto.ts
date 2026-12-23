import { z } from 'zod'

/**
 * The answer of `tensense/session/get` (os-10sense's SessionController.php): who
 * the login session belongs to, and the token that POSTs must send back in
 * `X-CSRFToken`. Without a session the endpoint answers 401.
 */
export const SessionSchema = z.object({
  username: z.string(),
  /** The firewall's, without the domain. A plugin from before it leaves it out. */
  hostname: z.string().optional(),
  csrf: z.string().min(1),
  password_change_required: z.enum(['0', '1']),
  /**
   * The URL patterns of the user's privileges, as core's ACL has them. A plugin
   * from before them leaves it out: then nothing is hidden.
   */
  access: z.array(z.string()).optional(),
})
