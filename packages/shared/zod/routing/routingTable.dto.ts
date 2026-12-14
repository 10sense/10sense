import { z } from 'zod'

// OPNsense\Diagnostics\Api\InterfaceController::getRoutesAction, which passes
// on scripts/routes/show_routes.py (`netstat -r`).
const RoutingTableRowSchema = z.object({
  proto: z.enum(['ipv4', 'ipv6']),
  destination: z.string(),
  gateway: z.string(),
  flags: z.string(),
  netif: z.string(),
  /** Assigned interface name, e.g. "WAN"; empty for unassigned devices. */
  intf_description: z.string().optional(),
})
export type RoutingTableRow = z.infer<typeof RoutingTableRowSchema>

// Routes sharing a destination are nested under a parent whose other values
// are null.
export const RoutingTableSchema = z.array(
  z.union([z.object({ _children: z.array(RoutingTableRowSchema) }), RoutingTableRowSchema])
)

// OPNsense\Diagnostics\Api\InterfaceController::delRouteAction. The spec types
// the POST body (destination, family, gateway) but not the response.
// "found" means removed; "not_found" is also what a failed `route delete`
// returns; "error" means the request lacked a field.
export const RouteRemovalSchema = z.looseObject({
  message: z.enum(['found', 'not_found', 'error']),
})
