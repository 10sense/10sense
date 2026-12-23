import { z } from 'zod'
import { SaveResultSchema } from '../common.dto'

/** What `tensense/account/password` takes (os-10sense's AccountController.php). */
export interface PasswordChange {
  current: string
  password: string
  confirm: string
}

export const PasswordResultSchema = SaveResultSchema.extend({
  /** Why it was refused, when no field is at fault. */
  message: z.string().optional(),
})
