import { ref } from 'vue'
import { defineStore } from 'pinia'
import { msg } from '@shared/i18n/message'
import {
  AuthServerOptionsSchema,
  AuthServerRowsSchema,
  AuthServerSaveSchema,
  AuthServerSchema,
  type AuthServerOptions,
} from '@shared/zod/settings/authentication/servers.dto'
import { getJson, postJson } from '@/lib/api'
import type { ModelOptions, ModelValue, ModelValues } from '@/lib/model/wire'
import { schemaFields } from '@/lib/model/schema'
import { actionSlice, editorSlice, listSlice, type ModelDetail } from '@/store/slices'
import { appliesTo, serverDefaults, serverModel } from '../models'

export interface AuthServer {
  id: string
  name: string
  type: string
  description: string
  host: string
  /** Whether its drawer opens. An older plugin only lists the local database. */
  editable: boolean
}

const fields = schemaFields(serverModel)

/**
 * The authentication servers (the plugin's `auth_servers`: the legacy
 * system_authservers.php). Saving and removing take effect at once, as on that
 * page: there is no reconfigure.
 */
export const useAuthServersStore = defineStore('settings/authentication/servers', () => {
  /** What the plugin offers, as of the last record opened. */
  const catalog = ref<AuthServerOptions | null>(null)

  const list = listSlice<AuthServer>({
    loadFailed: msg('settings.authentication.servers.errors.load'),
    async fetch() {
      return AuthServerRowsSchema.parse(await getJson('/tensense/auth_servers/search')).rows
    },
  })

  const editor = editorSlice<ModelValues, ModelDetail>({
    errors: {
      load: msg('settings.authentication.servers.errors.load_one'),
      save: msg('settings.authentication.servers.errors.save'),
      rejected: msg('settings.authentication.servers.errors.rejected'),
    },
    notify: {
      created: 'settings.authentication.servers.notify.created',
      saved: 'settings.authentication.servers.notify.saved',
    },
    prefix: 'server',
    async read(id) {
      const [options, record] = await Promise.all([
        getJson('/tensense/auth_servers/options').then((raw) => AuthServerOptionsSchema.parse(raw)),
        id
          ? getJson('/tensense/auth_servers/get/{id}', { id }).then((raw) =>
              AuthServerSchema.parse(raw)
            )
          : undefined,
      ])
      catalog.value = options

      const form: ModelValues = { ...blank(options) }
      for (const { key, kind } of fields) {
        const value = record?.server[key]
        if (value === undefined) continue
        form[key] =
          kind === 'check' ? value === '1' : kind === 'multi' ? [value].flat() : `${value}`
      }
      for (const { name, kind } of options.types.flatMap((type) => type.fields)) {
        const value = record?.server[name]
        if (value !== undefined) form[name] = kind === 'checkbox' ? value === '1' : `${value}`
      }

      const choices: ModelOptions = {
        type: options.types.map(({ type, description }) => ({ value: type, label: description })),
        sync_memberof_groups: options.groups.map((group) => ({ value: group, label: group })),
        sync_default_groups: options.groups.map((group) => ({ value: group, label: group })),
      }
      for (const field of options.types.flatMap((type) => type.fields)) {
        if (field.kind === 'select') choices[field.name] = field.options
      }
      return { id: id ?? null, form, options: choices }
    },
    write: ({ id }, form) => {
      const body = wireForm(form, catalog.value)
      return id === null
        ? postJson('/tensense/auth_servers/add', { server: body })
        : postJson('/tensense/auth_servers/set/{id}', { server: body }, { id })
    },
    // What the plugin would refuse, as the user types: the same checks as a save, without saving.
    verify: ({ id }, form) => {
      const body = { server: wireForm(form, catalog.value) }
      return id === null
        ? postJson('/tensense/auth_servers/validate', body)
        : postJson('/tensense/auth_servers/validate/{id}', body, { id })
    },
    describe: (form) => String(form.name ?? ''),
    onSaved: () => list.load(),
  })

  /** `name` is for the messages. */
  const removal = actionSlice<[id: string, name: string]>({
    failed: (_, name) => msg('settings.authentication.servers.errors.remove', { name }),
    done: (_, name) => msg('settings.authentication.servers.notify.removed', { name }),
    async run(id) {
      const { result } = AuthServerSaveSchema.parse(
        await postJson('/tensense/auth_servers/del/{id}', {}, { id })
      )
      if (result !== 'deleted') return []
      await list.load()
    },
  })

  return { catalog, list, editor, removal }
})

/** The values of a new server: the legacy form's, and the defaults that the connectors give. */
function blank(options: AuthServerOptions): ModelValues {
  const form: ModelValues = {}
  for (const { key, kind } of fields) {
    form[key] = kind === 'check' ? false : kind === 'multi' || kind === 'tags' ? [] : ''
  }
  Object.assign(form, serverDefaults)
  for (const { name, kind, default: initial } of options.types.flatMap((type) => type.fields)) {
    form[name] = kind === 'checkbox' ? initial !== '' && initial !== '0' : initial
  }
  return form
}

/** What a save sends: the fields of the form's type, a check box as "0"/"1". */
export function wireForm(
  form: ModelValues,
  catalog: AuthServerOptions | null
): Record<string, ModelValue> {
  const type = String(form.type ?? '')
  const body: Record<string, ModelValue> = { type, name: form.name ?? '' }
  for (const { key } of fields) {
    if (key === 'type' || key === 'name') continue
    if (!appliesTo[key as keyof typeof appliesTo](type)) continue
    if (key === 'radius_acct_port' && form.radius_srvcs !== 'both') continue
    const value = form[key]
    body[key] = typeof value === 'boolean' ? (value ? '1' : '0') : (value ?? '')
  }
  for (const { name } of catalog?.types.find((t) => t.type === type)?.fields ?? []) {
    const value = form[name]
    body[name] = typeof value === 'boolean' ? (value ? '1' : '0') : (value ?? '')
  }
  return body
}
