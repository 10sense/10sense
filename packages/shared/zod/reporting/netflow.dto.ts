import { z } from 'zod'
import { OptionListSchema, phpRecord } from '../common.dto'

// OPNsense\Diagnostics\Api\NetflowController.

/** `is_enabled`; `local` is 1 when data is collected on the firewall itself, for Insight. */
export const NetflowEnabledSchema = z.looseObject({ local: z.number() })

export const NetflowConfigSchema = z.looseObject({
  netflow: z.looseObject({
    capture: z.looseObject({
      interfaces: OptionListSchema,
      egress_only: OptionListSchema,
      version: OptionListSchema,
      targets: OptionListSchema,
    }),
    collect: z.looseObject({ enable: z.string() }),
    activeTimeout: z.string(),
    inactiveTimeout: z.string(),
  }),
})

/** `cache_stats`, by netgraph node. */
export const NetflowCacheSchema = phpRecord(
  z.looseObject({
    if: z.string(),
    SrcIPaddresses: z.number(),
    DstIPaddresses: z.number(),
    Pkts: z.number(),
  })
)
