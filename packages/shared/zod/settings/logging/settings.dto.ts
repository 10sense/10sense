import { z } from 'zod'

// OPNsense\Syslog\Api\SettingsController::getAction: the whole model. The
// destinations in it are read one by one instead (destinations.dto.ts).
export const SyslogSettingsSchema = z.looseObject({
  syslog: z.looseObject({
    general: z.looseObject({
      loglocal: z.string(),
      maxpreserve: z.string(),
      /** '' when there is no maximum. */
      maxfilesize: z.string(),
    }),
  }),
})
