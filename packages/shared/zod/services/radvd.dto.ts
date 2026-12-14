import { z } from 'zod'

// Router Advertisements (OPNsense\Radvd\Api\SettingsController). The record
// `get_entry` endpoint is read field by field with `readModel`
// (lib/modelForm), so only the search rows are described here. A `%field`
// holds the display name of an interface or option field.

const text = z.string().catch('')
const name = text.optional()

/** search_entry: one row per interface that sends router advertisements. */
export const EntrySearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      uuid: z.string(),
      enabled: text,
      interface: text,
      '%interface': name,
      mode: text,
      '%mode': name,
      MinRtrAdvInterval: text,
      MaxRtrAdvInterval: text,
    })
  ),
})
export type EntrySearchRow = z.infer<typeof EntrySearchSchema>['rows'][number]

/** toggle_entry: "Enabled", "Disabled" or "failed". */
export const ToggleResultSchema = z.looseObject({ result: text })
