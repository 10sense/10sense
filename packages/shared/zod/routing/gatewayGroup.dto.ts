import { z } from 'zod'
import { OptionListSchema } from '../common.dto'

// OPNsense\Routing\Api\GroupSettingsController::searchAction
//
// Model values plus `gateways`, the members of each tier (keys "1".."5") with
// their monitoring status. A member without status is reported as "Disabled
// or inactive" and carries no measurements.
const GroupMemberSchema = z.looseObject({
  name: z.string(),
  address: z.string().optional(),
  status_translated: z.string(),
  /** Bootstrap context of the status: success, warning, danger or default. */
  label: z.string(),
  loss: z.string().optional(),
  delay: z.string().optional(),
  stddev: z.string().optional(),
})

export const GatewayGroupSearchSchema = z.object({
  rows: z.array(
    z.looseObject({
      uuid: z.string(),
      name: z.string(),
      // Comma-separated member names; `item` is tier 1.
      item: z.string().optional(),
      item2: z.string().optional(),
      item3: z.string().optional(),
      item4: z.string().optional(),
      item5: z.string().optional(),
      trigger: z.string(),
      '%trigger': z.string().optional(),
      poolopts: z.string().optional(),
      '%poolopts': z.string().optional(),
      descr: z.string().optional(),
      // PHP encodes an empty array as [] instead of an object.
      gateways: z
        .union([z.record(z.string(), z.array(GroupMemberSchema)), z.array(z.never())])
        .optional(),
    })
  ),
})
export type GatewayGroupSearchRow = z.infer<typeof GatewayGroupSearchSchema>['rows'][number]
export type GroupMemberWire = z.infer<typeof GroupMemberSchema>

// OPNsense\Routing\Api\GroupSettingsController::getAction
export const GatewayGroupItemSchema = z.object({
  gateway_group: z.object({
    name: z.string(),
    item: OptionListSchema.or(z.array(z.never())),
    item2: OptionListSchema.or(z.array(z.never())),
    item3: OptionListSchema.or(z.array(z.never())),
    item4: OptionListSchema.or(z.array(z.never())),
    item5: OptionListSchema.or(z.array(z.never())),
    trigger: OptionListSchema,
    poolopts: OptionListSchema,
    descr: z.string(),
  }),
})
