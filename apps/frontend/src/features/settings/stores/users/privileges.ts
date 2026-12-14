import { ref } from 'vue'
import { defineStore } from 'pinia'
import { msg } from '@shared/i18n/message'
import { optionsOf, selectedListOf, type Option } from '@shared/zod/common.dto'
import {
  PrivilegeItemSchema,
  PrivilegeSearchSchema,
} from '@shared/zod/settings/users/privileges.dto'
import { getJson, postJson, postSearch } from '@/lib/api'
import { editorSlice, listSlice } from '@/store/slices'

export interface Privilege {
  id: string
  name: string
  /** The pages and API endpoints it grants access to, one pattern per line. */
  match: string
  authority: string
  /** Names of those it is assigned to directly. */
  users: string[]
  groups: string[]
}

/** The ids of the users and groups that hold a privilege. */
export interface PrivilegeForm {
  users: string[]
  groups: string[]
}

interface PrivilegeDetail {
  id: string
  form: PrivilegeForm
  /** Every user and group. */
  users: Option[]
  groups: Option[]
}

/**
 * Privileges and who holds them (OPNsense\Auth\Api\PrivController). A save
 * applies at once.
 */
export const usePrivilegesStore = defineStore('settings/privileges', () => {
  /** The list has loaded at least once. */
  const isLoaded = ref(false)
  const list = listSlice<Privilege>({
    loadFailed: msg('settings.users.privileges.errors.load'),
    async fetch() {
      const { rows } = PrivilegeSearchSchema.parse(await postSearch('/auth/priv/search'))
      isLoaded.value = true
      return rows
    },
  })

  const editor = editorSlice<PrivilegeForm, PrivilegeDetail>({
    errors: {
      load: msg('settings.users.privileges.errors.load_one'),
      save: msg('settings.users.privileges.errors.save'),
      rejected: msg('settings.users.privileges.errors.rejected'),
    },
    // Privileges cannot be created.
    notify: {
      created: 'settings.users.privileges.saved',
      saved: 'settings.users.privileges.saved',
    },
    prefix: 'priv',
    async read(id = '') {
      const { priv } = PrivilegeItemSchema.parse(await getJson('/auth/priv/get_item/{id}', { id }))
      return {
        id,
        form: { users: selectedListOf(priv.users), groups: selectedListOf(priv.groups) },
        users: optionsOf(priv.users),
        groups: optionsOf(priv.groups),
      }
    },
    write({ id }, { users, groups }) {
      // Always both, empty or not: upstream takes the privilege from everyone
      // who is not listed.
      const priv = { users: users.join(','), groups: groups.join(',') }
      return postJson('/auth/priv/set_item/{id}', { priv }, { id })
    },
    describe: (_, { id }) => list.rows.find((row) => row.id === id)?.name ?? id,
    onSaved: () => list.load(),
  })

  return { list, isLoaded, editor }
})
