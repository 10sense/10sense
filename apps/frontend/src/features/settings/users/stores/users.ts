import { defineStore } from 'pinia'
import { msg } from '@shared/i18n/message'
import {
  optionsOf,
  SaveResultSchema,
  selectedListOf,
  selectedOf,
  type Option,
} from '@shared/zod/common.dto'
import {
  NewOtpSeedSchema,
  UserItemSchema,
  UserSearchSchema,
} from '@shared/zod/settings/users/users.dto'
import { getJson, postJson, postSearch } from '@/lib/api'
import { actionSlice, editorSlice, listSlice } from '@/store/slices'

/** A row of the list. */
export interface User {
  id: string
  name: string
  fullName: string
  /** Names, as one text. */
  groups: string
}

/** The fields of the drawer, and no others: see `editorSlice`. */
export interface UserForm {
  disabled: boolean
  name: string
  /** Empty leaves the password as it is. */
  password: string
  /** The firewall replaces the password with a random one. */
  scrambled_password: boolean
  descr: string
  email: string
  comment: string
  landing_page: string
  language: string
  shell: string
  expires: string
  group_memberships: string[]
  priv: string[]
  otp_seed: string
  authorizedkeys: string
}

export interface UserDetail {
  /** null for a new one. */
  id: string | null
  form: UserForm
  /** What defines the user: `system` or `user`. */
  scope: string
  uid: string
  options: Record<'language' | 'shell' | 'group_memberships' | 'priv', Option[]>
}

const flag = (value: boolean) => (value ? '1' : '0')

/**
 * Users (OPNsense\Auth\Api\UserController). Saving or removing one takes effect
 * at once: there is nothing to apply. Their API keys have their own store.
 *
 * The form holds secrets, so it exists only while the drawer is open.
 */
export const useUsersStore = defineStore('settings/users', () => {
  const list = listSlice<User>({
    loadFailed: msg('settings.users.users.errors.load'),
    async fetch() {
      const { rows } = UserSearchSchema.parse(await postSearch('/auth/user/search'))
      return rows.map((row) => ({
        id: row.uuid,
        name: row.name,
        fullName: row.descr,
        groups: row['%group_memberships'] ?? row.group_memberships,
      }))
    },
  })

  const editor = editorSlice<UserForm, UserDetail>({
    errors: {
      load: msg('settings.users.users.errors.load_one'),
      save: msg('settings.users.users.errors.save'),
      rejected: msg('settings.users.users.errors.rejected'),
    },
    notify: {
      created: 'settings.users.users.notify.created',
      saved: 'settings.users.users.notify.saved',
    },
    prefix: 'user',
    async read(id) {
      const { user } = UserItemSchema.parse(
        id ? await getJson('/auth/user/get/{uuid}', { uuid: id }) : await getJson('/auth/user/get')
      )
      return {
        id: id ?? null,
        form: {
          disabled: user.disabled === '1',
          name: user.name,
          password: '',
          // An order to the firewall, which does not remember it.
          scrambled_password: false,
          descr: user.descr,
          email: user.email,
          comment: user.comment,
          landing_page: user.landing_page,
          language: selectedOf(user.language),
          shell: selectedOf(user.shell),
          expires: user.expires,
          group_memberships: selectedListOf(user.group_memberships),
          priv: selectedListOf(user.priv),
          otp_seed: user.otp_seed,
          authorizedkeys: user.authorizedkeys,
        },
        scope: user.scope,
        uid: user.uid,
        options: {
          language: optionsOf(user.language),
          shell: optionsOf(user.shell),
          group_memberships: optionsOf(user.group_memberships),
          priv: optionsOf(user.priv),
        },
      }
    },
    write({ id }, { password, ...form }) {
      const user = {
        ...form,
        // Left out when untouched.
        ...(password !== '' && { password }),
        disabled: flag(form.disabled),
        scrambled_password: flag(form.scrambled_password),
        group_memberships: form.group_memberships.join(','),
        priv: form.priv.join(','),
      }
      return id
        ? postJson('/auth/user/set/{uuid}', { user }, { uuid: id })
        : postJson('/auth/user/add', { user })
    },
    describe: (form) => form.name,
    onSaved: () => list.load(),
  })

  /** Generates an OTP seed and hands it to `use`; the user has it once it is saved. */
  const newSeed = actionSlice<[use: (seed: string) => void]>({
    failed: msg('settings.users.users.errors.new_seed'),
    async run(use) {
      const { seed } = NewOtpSeedSchema.parse(await getJson('/auth/user/new_otp_seed'))
      use(seed)
    },
  })

  /** `name` is for the messages. */
  const removal = actionSlice<[id: string, name: string]>({
    failed: (_, name) => msg('settings.users.users.errors.remove', { name }),
    done: (_, name) => msg('settings.users.users.notify.removed', { name }),
    async run(id) {
      const { result } = SaveResultSchema.parse(
        await postJson('/auth/user/del/{uuids}', {}, { uuids: id })
      )
      // Refused, and the answer gives no reason.
      if (result !== 'deleted') return []
      await list.load()
    },
  })

  return { list, editor, newSeed, removal }
})
