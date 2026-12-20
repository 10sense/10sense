import { z } from 'zod'
import { OptionListSchema } from '../common.dto'

/** `source_nat/get`: how source NAT rules are made (`filter.general.snat_mode`). */
export const SourceNatModeSchema = z.looseObject({
  filter: z.looseObject({
    general: z.looseObject({ snat_mode: OptionListSchema }),
  }),
})
