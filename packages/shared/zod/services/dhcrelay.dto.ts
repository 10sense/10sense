import { z } from 'zod'

// DHCP Relay (OPNsense\DHCRelay\Api\SettingsController, ServiceController).
// The record `get_*` endpoints are read field by field with `readModel`
// (lib/modelForm), so only their wrapper is described here. A `%field` holds
// the display name of an interface or relation field; upstream leaves it out
// when the field is empty.

const text = z.string().catch('')
const name = text.optional()

const Row = z.looseObject({ uuid: z.string() })

/**
 * search_relay: `status` is the relay daemon's, as upstream's status LED:
 * "green" running, "red" not running, "grey" not started (e.g. disabled).
 */
export const RelaySearchSchema = z.looseObject({
  rows: z.array(
    Row.extend({
      enabled: text,
      interface: text,
      '%interface': name,
      destination: text,
      '%destination': name,
      agent_info: text,
      status: text,
    })
  ),
})
export type RelaySearchRow = z.infer<typeof RelaySearchSchema>['rows'][number]

/** search_dest: `server` is comma-separated addresses. */
export const DestinationSearchSchema = z.looseObject({
  rows: z.array(Row.extend({ name: text, server: text })),
})

/** toggle_relay: "Enabled", "Disabled" or "failed". */
export const ToggleResultSchema = z.looseObject({ result: text })
