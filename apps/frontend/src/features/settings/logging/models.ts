import { bool, defineModel, option, options, text } from '@/lib/model/schema'

/**
 * A remote destination: OPNsense\Syslog\Api\SettingsController, model
 * `destinations.destination`, forms/dialogDestination.xml.
 */
export const destinationModel = defineModel({
  enabled: bool(),
  transport: option(),
  hostname: text(),
  port: text(),
  /** Empty for none. */
  certificate: option(),
  rfc5424: bool(),
  suppress: bool({ optional: true }),
  description: text(),
  /** What to send; everything when empty. */
  program: options(),
  level: options(),
  facility: options(),
})
