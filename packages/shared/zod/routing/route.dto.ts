import { z } from 'zod'

// OPNsense\Routes\Api\RoutesController::searchrouteAction
export const RouteSearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      uuid: z.string(),
      network: z.string(),
      /** Gateway name. */
      gateway: z.string(),
      /** Display text, e.g. "WAN_DHCP - 10.11.70.1". */
      '%gateway': z.string().optional(),
      descr: z.string().nullish(),
      enabled: z.string(),
    })
  ),
})
export type RouteSearchRow = z.infer<typeof RouteSearchSchema>['rows'][number]

// RoutesController::togglerouteAction / delrouteAction
export const RouteActionResultSchema = z.looseObject({ result: z.string() })

// RoutesController::ecmpEnabledAction
export const EcmpStatusSchema = z.looseObject({ status: z.enum(['on', 'off', 'failed']) })

// RoutesController::reconfigureAction
export const RoutesReconfigureSchema = z.looseObject({ status: z.string() })
