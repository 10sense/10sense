import { bool, defineModel, option, options, text, type ModelValuesOf } from '@/lib/model/schema'

// Monit's records as the model stores them (models/OPNsense/Monit/Monit.xml),
// each in the order of its dialog (controllers/OPNsense/Monit/forms/*.xml)
// but for its name or description, which comes first.

/** A service Monit checks: a process, a file, a host, the system... */
export const serviceModel = defineModel({
  enabled: bool(),
  name: text(),
  description: text(),
  type: option(),
  pidfile: text(),
  match: text(),
  path: text(),
  timeout: text(),
  starttimeout: text(),
  address: text(),
  interface: option(),
  start: text(),
  stop: text(),
  tests: options(),
  depends: options(),
  polltime: text(),
  invertpolltime: bool(),
})
export type ServiceForm = ModelValuesOf<typeof serviceModel>

/**
 * A test of a service. Its `type` is left out: upstream hides it until its
 * checks are complete, and the firewall keeps the one it has.
 */
export const testModel = defineModel({
  name: text(),
  condition: text(),
  action: option(),
  path: text(),
})
export type TestForm = ModelValuesOf<typeof testModel>

/** Who is told of which events, and how. */
export const alertModel = defineModel({
  enabled: bool(),
  recipient: text(),
  description: text(),
  noton: bool(),
  events: options(),
  format: text(),
  reminder: text(),
})
