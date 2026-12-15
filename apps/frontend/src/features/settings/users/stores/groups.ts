import { defineStore } from 'pinia'
import { getJson, postJson, postSearch } from '@/lib/api'
import { schemaFields } from '@/lib/modelSchema'
import { actionSlice, listSlice, modelCheck, modelEditorSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { SaveResultSchema } from '@shared/zod/common.dto'
import { GroupSearchSchema } from '@shared/zod/settings/users/groups.dto'
import { groupModel } from '../models'

export interface Group {
  id: string
  name: string
  members: number
  description: string
}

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

  // Every field is sent, also when it is empty: upstream leaves a field that is
  // missing as it is.
  const editor = modelEditorSlice({
    fields: schemaFields(groupModel),
    verify: modelCheck({ module: 'auth', controller: 'group', path: 'group' }),
    node: 'group',
    get: (id) =>
      id ? getJson('/auth/group/get/{uuid}', { uuid: id }) : getJson('/auth/group/get'),
    set: (id, body) =>
      id
        ? postJson('/auth/group/set/{uuid}', body, { uuid: id })
        : postJson('/auth/group/add', body),
    errors: {
      load: msg('settings.users.groups.errors.load_one'),
      save: msg('settings.users.groups.errors.save'),
      rejected: msg('settings.users.groups.errors.rejected'),
    },
    notify: {
      created: 'settings.users.groups.notify.created',
      saved: 'settings.users.groups.notify.saved',
    },
    describe: (form) => String(form.name ?? ''),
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
