import { bool, defineModel, option, text } from '@/lib/model/schema'

// Routing's records as the models store them, each in the order of its dialog.

/** A static route: models/OPNsense/Routes/Route.xml, forms/dialogEditRoute.xml. */
export const routeModel = defineModel({
  enabled: bool(),
  network: text(),
  /** The gateway's name; the firewall offers the configured gateways. */
  gateway: option(),
  descr: text(),
})

/**
 * A gateway: models/OPNsense/Routing/Gateways.xml, forms/dialogEditGateway.xml.
 * `disabled` is shown inverted, as "Enabled". A dynamic gateway reads back
 * `gateway` as empty ("dynamic" in the list).
 */
export const gatewayModel = defineModel({
  disabled: bool(),
  name: text(),
  interface: option(),
  ipprotocol: option(),
  priority: text(),
  gateway: text(),
  defaultgw: bool(),
  fargw: bool(),
  monitor_disable: bool(),
  monitor_noroute: bool(),
  monitor_killstates: bool(),
  monitor_killstates_priority: bool(),
  monitor: text(),
  force_down: bool(),
  nosync: bool(),
  weight: text(),
  latencylow: text(),
  latencyhigh: text(),
  losslow: text(),
  losshigh: text(),
  interval: text(),
  time_period: text(),
  loss_interval: text(),
  data_length: text(),
  descr: text(),
})
