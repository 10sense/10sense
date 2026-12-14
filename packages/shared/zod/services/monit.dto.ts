import { z } from 'zod'

// Monit (OPNsense\Monit\Api\SettingsController, StatusController,
// ServiceController). The record `get_*` endpoints are read field by field
// with `readModel` (lib/modelForm), so only their wrapper is described here.
// A `%field` holds the display name of an option or relation field; upstream
// leaves it out when the field is empty.

const text = z.string().catch('')
const name = text.optional()

const Row = z.looseObject({ uuid: z.string() })

/** search_service: `tests` and `depends` are comma-separated uuids. */
export const ServiceSearchSchema = z.looseObject({
  rows: z.array(
    Row.extend({
      enabled: text,
      name: text,
      type: text,
      '%type': name,
      tests: text,
      '%tests': name,
      description: text,
    })
  ),
})
export type ServiceSearchRow = z.infer<typeof ServiceSearchSchema>['rows'][number]

/** search_test */
export const TestSearchSchema = z.looseObject({
  rows: z.array(
    Row.extend({
      name: text,
      condition: text,
      action: text,
      '%action': name,
    })
  ),
})
export type TestSearchRow = z.infer<typeof TestSearchSchema>['rows'][number]

/** search_alert: `events` are comma-separated keys. */
export const AlertSearchSchema = z.looseObject({
  rows: z.array(
    Row.extend({
      enabled: text,
      recipient: text,
      noton: text,
      events: text,
      '%events': name,
      description: text,
    })
  ),
})
export type AlertSearchRow = z.infer<typeof AlertSearchSchema>['rows'][number]

/**
 * status/get/text: on success `status` is Monit's text report as HTML (a
 * `<pre>` with its colours as spans); on failure, why, e.g. that Monit's
 * socket does not answer.
 */
export const StatusReportSchema = z.looseObject({ result: text, status: text })

/**
 * status/get/xml: Monit's report as XML turned to JSON; `service` is one
 * object for one service. Read for the times only, which the text report
 * gives in the firewall's time zone without naming it.
 */
const XmlService = z.looseObject({ name: text, collected_sec: text })
export const StatusXmlSchema = z.looseObject({
  result: text,
  status: z
    .looseObject({
      service: z
        .union([z.array(XmlService), XmlService])
        .transform((value) => [value].flat())
        .catch([]),
    })
    .catch({ service: [] }),
})

/** toggle_service, toggle_alert: "Enabled", "Disabled" or "failed". */
export const ToggleResultSchema = z.looseObject({ result: text })
