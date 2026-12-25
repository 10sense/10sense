import { bool, defineModel, list, option, text } from '@/lib/model/schema'

// DHCP Relay's records as the model stores them
// (models/OPNsense/DHCRelay/DHCRelay.xml), each in the order of its dialog
// (controllers/OPNsense/DHCRelay/forms/*.xml).

/** dialogRelay.xml: an interface whose DHCP requests go to a destination. */
export const relayModel = defineModel({
  enabled: bool(),
  interface: option(),
  destination: option(),
  agent_info: bool(),
  circuit_id: text(),
  remote_id: text(),
  carp_depend_on: option(),
})

/** dialogDest.xml: the DHCP servers a relay sends requests to. */
export const destinationModel = defineModel({
  name: text(),
  server: list(),
})
