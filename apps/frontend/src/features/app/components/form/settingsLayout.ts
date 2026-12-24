import { computed, inject, type InjectionKey } from 'vue'
import type { ModelDefaults } from '@shared/api/modelRules'
import type { ModelField, ModelOptions, ModelValues } from '@/lib/modelForm'

/** The fields a settings form has, not where they are: its template places them by key. */
export interface SettingsModel {
  fields: readonly ModelField[]
  /** Their texts are `<textBase>.fields.<key>`. */
  textBase: string
  /** Keys that do not apply to the values being edited, and so do not show. */
  hidden?: (values: ModelValues) => readonly string[]
  /** For a closed panel to tell how many of its fields differ. */
  defaults?: ModelDefaults
}

/** What `SettingsForm` gives the `SettingsFields` and `SettingsPanel` in it. */
export interface SettingsLayoutContext {
  readonly model: SettingsModel | undefined
  readonly idPrefix: string
  readonly values: ModelValues
  readonly options: ModelOptions
  readonly errors: Record<string, string>
  readonly required: readonly string[]
  readonly valid: readonly string[]
}

export const settingsLayoutKey: InjectionKey<SettingsLayoutContext> = Symbol('settingsLayout')

/** The form around, and its fields of the given keys, in that order. */
export function useSettingsLayout(keys: () => readonly string[]) {
  const form = inject(settingsLayoutKey)
  const model = form?.model
  if (!form || !model) throw new Error('Not in a SettingsForm with a `model`')
  const byKey = new Map(model.fields.map((field) => [field.key, field]))
  const fields = computed(() =>
    keys().map((key) => {
      const field = byKey.get(key)
      if (!field) throw new Error(`The form has no field '${key}'`)
      return field
    })
  )
  const hidden = computed(() => model.hidden?.(form.values) ?? [])
  return { form, model, fields, hidden }
}
