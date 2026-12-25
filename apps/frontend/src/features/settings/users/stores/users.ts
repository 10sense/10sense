import { defineStore } from 'pinia'
import { msg } from '@shared/i18n/message'
import { NewOtpSeedSchema, UserSearchSchema } from '@shared/zod/settings/users/users.dto'
import { getJson, postJson, postSearch } from '@/lib/api'
import { schemaFields } from '@/lib/model/schema'
import { actionSlice, modelCheck, recordSlices } from '@/store/slices'
import { AuthUserUserItem } from '@shared/api/generated/rules/auth'
import { userModel } from '../models'

/** A row of the list. */
export interface User {
  id: string
  name: string
  fullName: string
  /** Names, as one text. */
  groups: string
}

/**
 * The body of a check or a save, but for an empty password: that leaves it as it
 * is, where the firewall would set it to nothing.
 */
function withoutEmptyPassword(body: Record<string, unknown>) {
  const { password, ...rest } = body.user as Record<string, unknown>
  return { user: password === '' ? rest : { ...rest, password } }
}

const check = modelCheck({ module: 'auth', controller: 'user', path: 'user' })

/**
 * Users (OPNsense\Auth\Api\UserController). Saving or removing one takes effect
 * at once: there is nothing to apply. Their API keys have their own store.
 *
 * The form holds secrets, so it exists only while the drawer is open.
 */
export const useUsersStore = defineStore('settings/users', () => {
  const { list, editor, removal } = recordSlices<User>({
    list: {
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
    },
    editor: {
      fields: schemaFields(userModel),
      rules: AuthUserUserItem,
      verify: (id, body) => check(id, withoutEmptyPassword(body)),
      node: 'user',
      async get(id) {
        const answer = (await (id
          ? getJson('/auth/user/get/{uuid}', { uuid: id })
          : getJson('/auth/user/get'))) as { user?: object }
        // The firewall sends no password; whatever it sent would stay out of the form.
        const { user } = answer
        return user ? { ...answer, user: { ...user, password: '' } } : answer
      },
      set: (id, body) => {
        const user = withoutEmptyPassword(body)
        return id
          ? postJson('/auth/user/set/{uuid}', user, { uuid: id })
          : postJson('/auth/user/add', user)
      },
      errors: {
        load: msg('settings.users.users.errors.load_one'),
        save: msg('settings.users.users.errors.save'),
        rejected: msg('settings.users.users.errors.rejected'),
      },
      notify: {
        created: 'settings.users.users.notify.created',
        saved: 'settings.users.users.notify.saved',
      },
      describe: (form) => String(form.name ?? ''),
    },
    remove: (uuid) => postJson('/auth/user/del/{uuids}', {}, { uuids: uuid }),
    removeFailed: (name) => msg('settings.users.users.errors.remove', { name }),
    removed: (name) => msg('settings.users.users.notify.removed', { name }),
  })

  /**
   * Generates an OTP seed and hands it to `use`, with its `otpauth://` address
   * (`|USER|` for the username); the user has it once it is saved.
   */
  const newSeed = actionSlice<[use: (seed: string, uriTemplate: string) => void]>({
    failed: msg('settings.users.users.errors.new_seed'),
    async run(use) {
      const answer = NewOtpSeedSchema.parse(await getJson('/auth/user/new_otp_seed'))
      use(answer.seed, answer.otp_uri_template)
    },
  })

  return { list, editor, newSeed, removal }
})
