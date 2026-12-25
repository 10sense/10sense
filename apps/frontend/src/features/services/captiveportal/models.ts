import { bool, defineModel, list, option, options, text } from '@/lib/model/schema'

/**
 * A captive portal zone as the model stores it
 * (models/OPNsense/CaptivePortal/CaptivePortal.xml), in the order of its
 * dialog (controllers/OPNsense/CaptivePortal/forms/dialogZone.xml) but for
 * the description, which comes after Enabled.
 */
export const zoneModel = defineModel({
  enabled: bool(),
  description: text(),
  zoneid: text(),
  interfaces: options(),
  disableRules: bool(),
  roaming: bool(),
  authservers: options(),
  alwaysSendAccountingReqs: bool(),
  authEnforceGroup: option(),
  idletimeout: text(),
  hardtimeout: text(),
  concurrentlogins: bool(),
  certificate: option(),
  servername: text(),
  // Newer than some firewalls (not in 26.1): left out where the answer lacks them.
  corsPolicy: option({ optional: true }),
  corsOrigins: list({ optional: true }),
  allowedAddresses: list(),
  allowedMACAddresses: list(),
  extendedPreAuthData: bool(),
  template: option(),
})
