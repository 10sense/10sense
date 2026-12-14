import { z } from 'zod'
import { OptionListSchema } from '../common.dto'

// OPNsense\Routing\Api\SettingsController::searchGatewayAction
//
// Rows come from Gateways::gatewaysIndexedByName plus status fields. The PHP
// notes the output types are inconsistent with the model on purpose (booleans
// here, "0"/"1" strings in get_gateway). Dynamic and virtual gateways
// (e.g. WAN_DHCP, Null4) have no UUID: their `uuid` is their name.
export const GatewaySearchSchema = z.object({
  rows: z.array(
    z.looseObject({
      uuid: z.string(),
      name: z.string(),
      interface_descr: z.string(),
      gateway: z.string().nullish(),
      /** Currently the active default gateway (computed, not the setting). */
      defaultgw: z.boolean(),
      /** The "Upstream Gateway" setting. */
      upstream: z.boolean().optional(),
      disabled: z.boolean().optional(),
      virtual: z.boolean().optional(),
      descr: z.string().nullish(),
      monitor: z.string().nullish(),
      ipprotocol: z.string().optional(),
      priority: z.union([z.string(), z.number()]).optional(),
      // Translated text, for display only.
      status: z.string(),
      // Language-independent severity, e.g. "fa fa-plug text-success".
      label_class: z.string(),
      // "~" when there is no measurement.
      delay: z.string(),
      stddev: z.string(),
      loss: z.string(),
    })
  ),
})
export type GatewaySearchRow = z.infer<typeof GatewaySearchSchema>['rows'][number]

// OPNsense\Routing\Api\SettingsController::getGatewayAction
// Model values as strings ("0"/"1" for booleans), option fields as OptionList.
export const GatewayItemSchema = z.object({
  gateway_item: z.record(z.string(), z.union([z.string(), z.null(), OptionListSchema])),
})

// SettingsController::delGatewayAction / toggleGatewayAction
// del: `result` is "deleted" or "failed"; "in use" is an HTTP error with
// `errorMessage`. toggle: `changed` is absent when the gateway was not found,
// false when it already had the requested state. Its `result` text is
// inverted upstream ("Enabled" after a disable), so don't read it.
export const GatewayActionResultSchema = z.looseObject({
  result: z.string(),
  changed: z.boolean().optional(),
})

// OPNsense\Routing\Api\SettingsController::reconfigureAction
export const RoutingReconfigureSchema = z.looseObject({ status: z.string() })
