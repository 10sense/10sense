import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { DHCRelayDHCRelayDestinationsItem } from '@shared/api/generated/rules/dhcrelay'
import { msg } from '@shared/i18n/message'
import { DestinationSearchSchema } from '@shared/zod/services/dhcrelay.dto'
import type { ModelValues } from '@/lib/model/wire'
import { schemaFields } from '@/lib/model/schema'
import { applySlice, modelCheck, recordSlices } from '@/store/slices'
import { destinationModel } from '../models'
import { dhcRelaySource } from '../sources'
import { useDhcRelayRelaysStore } from './relays'

export interface Destination {
  id: string
  name: string
  /** The DHCP servers' addresses. */
  servers: string[]
}

export const destinationName = (form: ModelValues) => String(form.name ?? '')

/** Destinations (`*Dest`): the DHCP servers a relay sends requests to. */
export const useDhcRelayDestinationsStore = defineStore('services/dhcrelay/destinations', () => {
  const relays = useDhcRelayRelaysStore()
  // Saved but not applied: one apply with the relays.
  const apply = applySlice(dhcRelaySource)

  const { list, editor, removal } = recordSlices<Destination>({
    apply: () => apply,
    list: {
      loadFailed: msg('services.dhcp_relay.destinations.errors.load'),
      async fetch() {
        const { rows } = DestinationSearchSchema.parse(
          await postSearch('/dhcrelay/settings/search_dest')
        )
        return rows.map((row) => ({
          id: row.uuid,
          name: row.name,
          servers: row.server.split(',').filter(Boolean),
        }))
      },
    },
    editor: {
      fields: schemaFields(destinationModel),
      verify: modelCheck({ module: 'dhcrelay', controller: 'settings', path: 'destinations' }),
      rules: DHCRelayDHCRelayDestinationsItem,
      node: 'destination',
      get: (id) =>
        id
          ? getJson('/dhcrelay/settings/get_dest/{uuid}', { uuid: id })
          : getJson('/dhcrelay/settings/get_dest'),
      set: (id, body) =>
        id
          ? postJson('/dhcrelay/settings/set_dest/{uuid}', body, { uuid: id })
          : postJson('/dhcrelay/settings/add_dest', body),
      errors: {
        load: msg('services.dhcp_relay.destinations.errors.load_one'),
        save: msg('services.dhcp_relay.destinations.errors.save'),
        rejected: msg('services.dhcp_relay.destinations.errors.rejected'),
      },
      notify: {
        created: 'services.dhcp_relay.destinations.notify.created',
        saved: 'services.dhcp_relay.destinations.notify.saved',
      },
      describe: destinationName,
    },
    remove: (uuid) => postJson('/dhcrelay/settings/del_dest/{uuid}', {}, { uuid }),
    removeFailed: (name) => msg('services.dhcp_relay.destinations.errors.remove', { name }),
    removed: (name) => msg('services.dhcp_relay.destinations.notify.removed', { name }),
    // The relays list their destinations by name.
    afterChange: () => (relays.list.attempted ? relays.list.load() : undefined),
  })

  return { list, apply, editor, removal }
})
