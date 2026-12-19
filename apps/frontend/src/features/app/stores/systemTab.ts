import { reactive } from 'vue'
import { isAxiosError } from 'axios'
import { msg } from '@shared/i18n/message'
import {
  optionsOf,
  selectedListOf,
  selectedOf,
  type Option,
  type OptionList,
} from '@shared/zod/common.dto'
import {
  SystemSettingsSchema,
  systemTabSchema,
  type SettingKind,
} from '@shared/zod/settings/system.dto'
import { getJson, postJson } from '@/lib/api'
import { saveOutcome, settingsFormSlice, type SettingsFormSlice } from '@/store/slices'

type Fields = Record<string, SettingKind>

export type SystemForm<F extends Fields> = {
  -readonly [K in keyof F]: F[K] extends 'flag' ? boolean : F[K] extends 'multi' ? string[] : string
}

export type SystemOptions<F extends Fields> = {
  -readonly [K in keyof F as F[K] extends 'select' | 'multi' ? K : never]: Option[]
}

export interface SystemTab<Form, Options> {
  settings: SettingsFormSlice<Form, Options>
  /** The firewall does not have the os-10sense plugin. */
  missing: boolean
  /** An empty form and no choices, to show the fields while `missing`. */
  blank: { form: Form; options: Options }
}

/** `reconfigure` restarts services one after another. */
const APPLY_TIMEOUT = 120_000

type Value = string | boolean | string[]

const toWire = (value: Value): string => {
  if (typeof value === 'boolean') return value ? '1' : '0'
  return Array.isArray(value) ? value.join(',') : value
}

const toValue = (kind: SettingKind, raw: unknown): Value => {
  if (kind === 'flag') return raw === '1'
  if (kind === 'text') return raw as string
  const list = raw as OptionList
  return kind === 'multi' ? selectedListOf(list) : selectedOf(list)
}

const isChoice = (kind: SettingKind) => kind === 'select' || kind === 'multi'

/**
 * One tab of the system settings that the os-10sense plugin serves, saved and
 * applied on its own.
 *
 * A save sends only the fields that were changed. An option list does not keep
 * the order of what is selected (it matters for the authentication servers), so
 * sending an untouched field back could reorder it.
 */
export function systemTab<const F extends Fields>(
  page: string,
  tab: string,
  fields: F,
  optional: (keyof F & string)[] = []
): SystemTab<SystemForm<F>, SystemOptions<F>> {
  type Form = SystemForm<F>
  type Options = SystemOptions<F>
  const schema = systemTabSchema(fields, optional)
  const entries = Object.entries(fields)
  /** What the firewall holds, in wire form. */
  let stored: Record<string, string> = {}

  const wireOf = (form: Form) =>
    Object.fromEntries(
      Object.entries(form as Record<string, Value>).map(([name, value]) => [name, toWire(value)])
    )

  /** The fields that differ from what the firewall holds, as `{ page: { tab: fields } }`. */
  const changes = (wire: Record<string, string>) => ({
    settings: {
      [page]: {
        [tab]: Object.fromEntries(
          Object.entries(wire).filter(([name, value]) => value !== stored[name])
        ),
      },
    },
  })

  const state = reactive({
    missing: false,
    blank: {
      form: Object.fromEntries(
        entries.map(([name, kind]) => [name, kind === 'flag' ? false : kind === 'multi' ? [] : ''])
      ) as Form,
      options: Object.fromEntries(
        entries.filter(([, kind]) => isChoice(kind)).map(([name]) => [name, []])
      ) as unknown as Options,
    },
    settings: settingsFormSlice<Form, Options>({
      errors: {
        load: msg('settings.system.errors.load'),
        save: msg('settings.system.errors.save'),
        rejected: msg('settings.system.errors.rejected'),
      },
      saved: 'settings.system.notify.saved',
      id: `settings:system:${page}:${tab}`,
      async read() {
        let answer: unknown
        try {
          answer = await getJson('/tensense/settings/get')
        } catch (error) {
          state.missing = isAxiosError(error) && error.response?.status === 404
          throw error
        }
        const served = SystemSettingsSchema.parse(answer).settings[page]?.[tab]
        // An older plugin serves the endpoint, but not this tab yet: it has no API for it either.
        // (So does a user without the privilege of any of its fields, whom set refuses anyway.)
        state.missing = served === undefined
        if (state.missing) throw new Error(`The plugin does not serve settings.${page}.${tab}`)
        const values = schema.parse(served)
        const present = entries.filter(([name]) => values[name] !== undefined)
        const form = Object.fromEntries(
          present.map(([name, kind]) => [name, toValue(kind, values[name])])
        ) as Form
        const options = Object.fromEntries(
          present
            .filter(([, kind]) => isChoice(kind))
            .map(([name]) => [name, optionsOf(values[name] as OptionList)])
        ) as unknown as Options
        stored = wireOf(form)
        return { form, options }
      },
      async write(form) {
        const wire = wireOf(form)
        const outcome = saveOutcome(
          await postJson('/tensense/settings/set', changes(wire)),
          `settings.${page}.${tab}`
        )
        if (outcome.saved) stored = wire
        return outcome
      },
      // What a save would send, to the check that saves nothing and applies nothing.
      verify: (form) => postJson('/tensense/settings/validate', changes(wireOf(form))),
      prefix: `settings.${page}.${tab}`,
      reconfigure: () =>
        postJson('/tensense/settings/reconfigure', {}, undefined, { timeout: APPLY_TIMEOUT }),
    }),
  })
  return state as unknown as SystemTab<Form, Options>
}
