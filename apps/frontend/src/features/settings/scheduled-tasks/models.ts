import { bool, defineModel, option, text } from '@/lib/model/schema'

/**
 * A job: models/OPNsense/Cron/Cron.xml, forms/dialogEdit.xml. `origin` is shown,
 * never written.
 */
export const jobModel = defineModel({
  enabled: bool(),
  description: text(),
  command: option(),
  minutes: text(),
  hours: text(),
  days: text(),
  months: text(),
  weekdays: text(),
  /** One per line. */
  parameters: text(),
  /** `cron`, or the module that created the job. */
  origin: text({ readonly: true }),
})
