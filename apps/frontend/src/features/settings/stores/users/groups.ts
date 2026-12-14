import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { actionSlice, editorSlice, listSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import {
  optionsOf,
  SaveResultSchema,
  selectedListOf,
  selectedOf,
  type Option,
} from '@shared/zod/common.dto'
import { GroupItemSchema, GroupSearchSchema } from '@shared/zod/settings/users/groups.dto'

export interface Group {
  id: string
  name: string
  members: number
  description: string
}

/** The fields of the drawer, and no others: see `editorSlice`. */
export interface GroupForm {
  name: string
  description: string
  /** Privilege ids. */
  priv: string[]
  /** User ids. */
  member: string[]
  /** Comma-separated, as `IpField` takes them. */
  source_networks: string
}

interface GroupRecord {
  /** null for a new one. */
  id: string | null
  /** Who defined it: "system" or "user". */
  scope: string
  gid: string
  /** Part of OPNsense; the firewall refuses to remove it. */
  isSystem: boolean
  form: GroupForm
  options: { priv: Option[]; member: Option[] }
}

/**
 * The wire value of the drawer's fields. Every field is sent, also when it is
 * empty: upstream leaves a field that is missing as it is.
 */
const toWire = ({ priv, member, ...fields }: GroupForm) => ({
  ...fields,
  priv: priv.join(','),
  member: member.join(','),
})

/**
 * Groups (OPNsense\Auth\Api\GroupController). Saving and removing apply at
 * once: the controller syncs the group to the system itself, and there is no
 * reconfigure.
 *
 * Upstream bugs:
 * - `local_group_set` (auth.inc) compares the whole member list with single user
 *   ids before splitting it, so a system account group with several members in
 *   one list gets none.
 * - `set` refuses a change that locks the caller out, but `del` does not.
 * - Saving a group that was removed meanwhile creates it again (`setBase`).
 */
export const useGroupsStore = defineStore('settings/groups', () => {
  const list = listSlice<Group>({
    loadFailed: msg('settings.users.groups.errors.load'),
    async fetch() {
      const { rows } = GroupSearchSchema.parse(await postSearch('/auth/group/search'))
      return rows.map(({ uuid, name, description, member }) => ({
        id: uuid,
        name,
        members: member.split(',').filter(Boolean).length,
        description,
      }))
    },
  })

  const editor = editorSlice<GroupForm, GroupRecord>({
    errors: {
      load: msg('settings.users.groups.errors.load_one'),
      save: msg('settings.users.groups.errors.save'),
      rejected: msg('settings.users.groups.errors.rejected'),
    },
    notify: {
      created: 'settings.users.groups.notify.created',
      saved: 'settings.users.groups.notify.saved',
    },
    prefix: 'group',
    async read(id) {
      const { group } = GroupItemSchema.parse(
        id
          ? await getJson('/auth/group/get/{uuid}', { uuid: id })
          : await getJson('/auth/group/get')
      )
      return {
        id: id ?? null,
        scope: group.scope,
        gid: group.gid,
        isSystem: group.scope === 'system',
        form: {
          name: group.name,
          description: group.description,
          priv: selectedListOf(group.priv),
          member: selectedListOf(group.member),
          source_networks: selectedOf(group.source_networks),
        },
        options: { priv: optionsOf(group.priv), member: optionsOf(group.member) },
      }
    },
    write: ({ id }, form) =>
      id
        ? postJson('/auth/group/set/{uuid}', { group: toWire(form) }, { uuid: id })
        : postJson('/auth/group/add', { group: toWire(form) }),
    describe: (form) => form.name,
    onSaved: () => list.load(),
  })

  /** `name` is for the messages. */
  const removal = actionSlice<[id: string, name: string]>({
    failed: (_, name) => msg('settings.users.groups.errors.remove', { name }),
    done: (_, name) => msg('settings.users.groups.notify.removed', { name }),
    async run(id) {
      const { result } = SaveResultSchema.parse(
        await postJson('/auth/group/del/{uuids}', {}, { uuids: id })
      )
      // Refused, and the answer gives no reason.
      if (result !== 'deleted') return []
      await list.load()
    },
  })

  return { list, editor, removal }
})
