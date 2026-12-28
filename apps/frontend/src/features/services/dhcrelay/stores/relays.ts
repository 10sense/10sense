import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { applySlice, modelCheck, recordSlices, toggleSlice } from '@/store/slices'
import { DHCRelayDHCRelayRelaysItem } from '@shared/api/generated/rules/dhcrelay'
import { msg } from '@shared/i18n/message'
import { RelaySearchSchema, type RelaySearchRow } from '@shared/zod/services/dhcrelay.dto'
import type { ModelValues } from '@/lib/model/wire'
import { schemaFields } from '@/lib/model/schema'
import { relayModel } from '../models'
import { dhcRelaySource } from '../sources'

/** The relay's daemon: running, not running, or not started (e.g. disabled). */
export type RelayState = 'running' | 'stopped' | 'off'

export interface Relay {
  id: string
  enabled: boolean
  /** The interface's key, e.g. `lan`, and its name. */
  interface: string
  interfaceName: string
  destination: string
  agentInfo: boolean
  state: RelayState
}

const states: Record<string, RelayState> = { green: 'running', red: 'stopped' }

function toRelay(row: RelaySearchRow): Relay {
  return {
    id: row.uuid,
    enabled: row.enabled === '1',
    interface: row.interface,
    interfaceName: row['%interface'] ?? row.interface,
    destination: row['%destination'] ?? row.destination,
    agentInfo: row.agent_info === '1',
    state: states[row.status] ?? 'off',
  }
}

/** Relays (`*Relay`): an interface whose DHCP requests go to a destination. */
export const useDhcRelayRelaysStore = defineStore('services/dhcrelay/relays', () => {
  // Saved but not applied: one apply with the destinations, as upstream's Apply.
  const apply = applySlice(dhcRelaySource, {
    // The relays' daemons have started or stopped.
    afterApply: () => (list.attempted ? list.load() : undefined),
  })

  const { list, editor, removal, reload } = recordSlices<Relay>({
    apply: () => apply,
    list: {
      loadFailed: msg('services.dhcp_relay.relays.errors.load'),
      async fetch() {
        const { rows } = RelaySearchSchema.parse(
          await postSearch('/dhcrelay/settings/search_relay')
        )
        return rows.map(toRelay)
      },
    },
    editor: {
      fields: schemaFields(relayModel),
      verify: modelCheck({ module: 'dhcrelay', controller: 'settings', path: 'relays' }),
      rules: DHCRelayDHCRelayRelaysItem,
      node: 'relay',
      get: (id) =>
        id
          ? getJson('/dhcrelay/settings/get_relay/{uuid}', { uuid: id })
          : getJson('/dhcrelay/settings/get_relay'),
      set: (id, body) =>
        id
          ? postJson('/dhcrelay/settings/set_relay/{uuid}', body, { uuid: id })
          : postJson('/dhcrelay/settings/add_relay', body),
      errors: {
        load: msg('services.dhcp_relay.relays.errors.load_one'),
        save: msg('services.dhcp_relay.relays.errors.save'),
        rejected: msg('services.dhcp_relay.relays.errors.rejected'),
      },
      notify: {
        created: 'services.dhcp_relay.relays.notify.created',
        saved: 'services.dhcp_relay.relays.notify.saved',
      },
      describe: (form) => relayName(form),
    },
    remove: (uuid) => postJson('/dhcrelay/settings/del_relay/{uuid}', {}, { uuid }),
    removeFailed: (name) => msg('services.dhcp_relay.relays.errors.remove', { name }),
    removed: (name) => msg('services.dhcp_relay.relays.notify.removed', { name }),
  })

  /** A relay by its interface's name; the record holds only the interface's key. */
  function relayName(form: ModelValues): string {
    const key = String(form.interface ?? '')
    return list.rows.find((row) => row.interface === key)?.interfaceName ?? key
  }

  /** Turns a relay on or off from the list, as upstream's row toggle; waits for an apply. */
  const toggle = toggleSlice({
    apply,
    post: (uuid, enabled) =>
      postJson(
        '/dhcrelay/settings/toggle_relay/{uuid}/{enabled}',
        {},
        { uuid, enabled: enabled ? '1' : '0' }
      ),
    failed: {
      enable: (name) => msg('services.dhcp_relay.relays.errors.enable', { name }),
      disable: (name) => msg('services.dhcp_relay.relays.errors.disable', { name }),
    },
    reload,
  })

  return { list, apply, editor, removal, toggle, relayName }
})
