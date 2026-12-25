import { defineModel, text } from '@/lib/model/schema'

/**
 * A tunable: OPNsense\Core\Api\TunablesController, model `sysctl.item`. `type`
 * and `default_value` are shown, never written.
 */
export const tunableModel = defineModel({
  tunable: text(),
  value: text(),
  descr: text(),
  /** `w` runtime, `t` boot-time, `r` read-only; empty when the running system does not know it. */
  type: text({ readonly: true }),
  default_value: text({ readonly: true }),
})
