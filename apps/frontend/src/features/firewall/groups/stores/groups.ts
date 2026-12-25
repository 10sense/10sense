import { defineStore } from 'pinia'
import { FirewallGroupIfgroupentryItem } from '@shared/api/generated/rules/firewall'
import { getJson, postJson, postSearch, RECONFIGURE_TIMEOUT } from '@/lib/api'
import { schemaFields } from '@/lib/model/schema'
import { applySlice, modelCheck, recordSlices } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { GroupSearchSchema, type GroupSearchRow } from '@shared/zod/firewall/group.dto'
import { groupModel } from '../models'

export interface Group {
  id: string
  name: string
  /** The members' descriptions, comma separated. */
  members: string
  sequence: string
  description: string
  /** Built in (OpenVPN, IPsec, WireGuard): neither edited nor removed. */
  builtIn: boolean
}

function toGroup(row: GroupSearchRow): Group {
  return {
    id: row.uuid,
    name: row.ifname,
    members: row.members,
    sequence: row.sequence,
    description: row.descr,
    // Upstream keys them by name; a record has a uuid.
    builtIn: !row.uuid.includes('-'),
  }
}

/** Interface groups (GroupController): rules for several interfaces at once. */
export const useGroupsStore = defineStore('firewall/groups', () => {
  // Saved but not applied: the interfaces are registered and the rules reloaded.
  const apply = applySlice({
    applied: 'firewall.groups.apply.applied',
    id: 'apply:groups',
    run: () =>
      postJson('/firewall/group/reconfigure', {}, undefined, { timeout: RECONFIGURE_TIMEOUT }),
  })

  const { list, editor, removal } = recordSlices<Group>({
    apply: () => apply,
    list: {
      loadFailed: msg('firewall.groups.errors.load'),
      async fetch() {
        const { rows } = GroupSearchSchema.parse(await postSearch('/firewall/group/search_item'))
        return rows.map(toGroup)
      },
    },
    editor: {
      fields: schemaFields(groupModel),
      rules: FirewallGroupIfgroupentryItem,
      verify: modelCheck({ module: 'firewall', controller: 'group', path: 'ifgroupentry' }),
      node: 'group',
      get: (id) =>
        id
          ? getJson('/firewall/group/get_item/{uuid}', { uuid: id })
          : getJson('/firewall/group/get_item'),
      set: (id, body) =>
        id
          ? postJson('/firewall/group/set_item/{uuid}', body, { uuid: id })
          : postJson('/firewall/group/add_item', body),
      errors: {
        load: msg('firewall.groups.errors.load_one'),
        save: msg('firewall.groups.errors.save'),
        rejected: msg('firewall.groups.errors.rejected'),
      },
      notify: {
        created: 'firewall.groups.notify.created',
        saved: 'firewall.groups.notify.saved',
      },
      describe: (form) => String(form.ifname ?? ''),
    },
    remove: (uuids) => postJson('/firewall/group/del_item/{uuids}', {}, { uuids }),
    removeFailed: msg('firewall.groups.errors.remove'),
    removed: (name) => msg('firewall.groups.notify.removed', { name }),
  })

  return { apply, list, editor, removal }
})
