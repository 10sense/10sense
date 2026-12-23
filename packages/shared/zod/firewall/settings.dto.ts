import { z } from 'zod'

const group = z.record(z.string(), z.unknown())

/**
 * settings/get of Firewall › Settings (SettingsController, from OPNsense
 * 27.1): the model's `settings` node, whose groups are the page's tabs.
 */
export const FirewallSettingsSchema = z.looseObject({
  filter: z.looseObject({
    settings: z.looseObject({ filter: group, nat: group, logging: group, alias: group }),
  }),
})
