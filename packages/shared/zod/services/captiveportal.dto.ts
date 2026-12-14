import { z } from 'zod'

// Captive Portal (OPNsense\CaptivePortal\Api\SettingsController,
// SessionController, VoucherController, TemplateController). Zones are read
// field by field with `readModel` (lib/modelForm); their search rows give the
// keys of option and relation fields, and `%field` their display names (left
// out when the field is empty).

const text = z.string().catch('')
const name = text.optional()
/** Seconds since the epoch; the session database stores them as floats. */
const seconds = z.coerce.number().catch(0)

/** search_zones: `interfaces` and `authservers` are comma-separated keys, `template` a uuid. */
export const ZoneSearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      uuid: z.string(),
      enabled: text,
      zoneid: text,
      roaming: text,
      interfaces: text,
      '%interfaces': name,
      authservers: text,
      '%authservers': name,
      template: text,
      description: text,
    })
  ),
})
/** toggle_zone: "Enabled" or "Disabled" once done, "failed" otherwise. */
export const ToggleResultSchema = z.looseObject({ result: z.string() })

export type ZoneSearchRow = z.infer<typeof ZoneSearchSchema>['rows'][number]

/** session/search (lib/db.py `list_clients`): times are in seconds. */
export const SessionSearchSchema = z.looseObject({
  rows: z.array(
    z.looseObject({
      sessionId: z.string(),
      zoneid: z.coerce.string().catch(''),
      userName: text.nullable().catch(''),
      authenticated_via: text.nullable().catch(''),
      ipAddress: text.nullable().catch(''),
      ipAddresses: z.array(z.string()).catch([]),
      macAddress: text.nullable().catch(''),
      startTime: seconds,
      last_accessed: seconds,
      bytes_in: z.coerce.number().catch(0),
      bytes_out: z.coerce.number().catch(0),
    })
  ),
})
export type SessionSearchRow = z.infer<typeof SessionSearchSchema>['rows'][number]

/** session/disconnect: the session as removed, `terminateCause` "UNKNOWN" when there was none. */
export const DisconnectResultSchema = z.looseObject({ terminateCause: z.string().optional() })

/** voucher/list_providers and list_voucher_groups: plain names. */
export const NameListSchema = z.array(z.string()).catch([])

/**
 * voucher/list_vouchers: times in seconds. Upstream gives an unused voucher
 * the current time as its start (and so an end), and works out its state.
 */
export const VoucherListSchema = z.array(
  z.looseObject({
    username: z.string(),
    validity: seconds,
    expirytime: seconds,
    starttime: seconds,
    endtime: seconds,
    state: text,
  })
)
export type VoucherListRow = z.infer<typeof VoucherListSchema>[number]

/** voucher/generate_vouchers: the new vouchers with their passwords, which nothing returns again. */
export const GeneratedVouchersSchema = z.array(
  z.looseObject({
    username: z.string(),
    password: z.string(),
    vouchergroup: text,
    validity: seconds,
    expirytime: seconds,
  })
)
export type GeneratedVoucher = z.infer<typeof GeneratedVouchersSchema>[number]

/** voucher/drop_expired_vouchers: `count` of the vouchers removed; `status` "error" on failure. */
export const DropResultSchema = z.looseObject({
  status: z.string(),
  count: z.coerce.number().optional(),
})

/** template/search_templates */
export const TemplateSearchSchema = z.looseObject({
  rows: z.array(z.looseObject({ uuid: z.string(), name: text, fileid: text })),
})

/** template/save_template: the name, and `error` when the firewall refused the file or the name. */
export const TemplateSaveResultSchema = z.looseObject({
  name: text.optional(),
  error: z.string().optional(),
})
