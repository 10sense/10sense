import { computed } from 'vue'
import type { ModelDefaults } from '@shared/api/modelRules'
import type { ModelField, ModelOptions, ModelValue, ModelValues } from '@/lib/modelForm'
import { useFormContext } from '@/features/app/composables/useFormChecks'
import { panelState } from './panelState'
import { shownFields } from './shownFields'

/** The fields a settings form has, not where they are: its template places them by key. */
export interface SettingsModel {
  fields: readonly ModelField[]
  /** Their texts are `<textBase>.fields.<key>`. */
  textBase: string
  /** Keys that do not apply to the values being edited: they do not show and are not checked. */
  hidden?: (values: ModelValues) => readonly string[]
  /** For a closed panel to tell how many of its fields differ. */
  defaults?: ModelDefaults
}

/**
 * The model fields of a form, for what places them by key in it
 * (`SettingsFields`, `SettingsPanel`, `SettingsPanelCard`): a form of model
 * fields has them in its context (`FormChecksContext.fields`), whether it is a
 * settings tab (`SettingsForm` with a `model`) or a record's drawer
 * (`useModelForm`).
 */
export interface FormFieldsContext {
  readonly fields: readonly ModelField[]
  /** The fields' texts are `<textBase>.fields.<key>`. */
  readonly textBase: string
  readonly idPrefix: string
  readonly values: ModelValues
  readonly options: ModelOptions
  /** Keys that do not apply to the values as they are. */
  readonly hidden: readonly string[]
  readonly errors: Record<string, string>
  readonly required: readonly string[]
  readonly valid: readonly string[]
  /** What keeps a closed panel from hiding a field (`useFormChecks`' `holding`). */
  readonly holding: { errors: Record<string, string>; required: readonly string[] }
  /** Whether the field differs from its default, where the form knows the defaults. */
  isCustomized(key: string): boolean
  /** Sets a field's value. */
  update(key: string, value: ModelValue): void
}

/** What a form has of its model fields, read when a field asks. */
export interface FormFieldsSource {
  fields: () => readonly ModelField[]
  textBase: () => string
  idPrefix: () => string
  values: () => ModelValues | null | undefined
  options: () => ModelOptions | null | undefined
  hidden?: () => readonly string[]
  /** The form's checks (`useFormChecks`). */
  checks: {
    errors: { readonly value: Record<string, string> }
    required: { readonly value: readonly string[] }
    valid: { readonly value: readonly string[] }
    holding: { readonly value: FormFieldsContext['holding'] }
  }
  isCustomized?: (key: string) => boolean
  update(key: string, value: ModelValue): void
}

/** The fields context of a form (`FormChecksOptions.fields`), over what the form holds now. */
export function formFieldsContext(source: FormFieldsSource): FormFieldsContext {
  const { checks } = source
  return {
    get fields() {
      return source.fields()
    },
    get textBase() {
      return source.textBase()
    },
    get idPrefix() {
      return source.idPrefix()
    },
    get values() {
      return source.values() ?? {}
    },
    get options() {
      return source.options() ?? {}
    },
    get hidden() {
      return source.hidden?.() ?? []
    },
    get errors() {
      return checks.errors.value
    },
    get required() {
      return checks.required.value
    },
    get valid() {
      return checks.valid.value
    },
    get holding() {
      return checks.holding.value
    },
    isCustomized: (key) => source.isCustomized?.(key) ?? false,
    update: (key, value) => source.update(key, value),
  }
}

/** The form around, and its fields of the given keys, in that order; without keys, all of them. */
export function useSettingsLayout(keys: () => readonly string[] | undefined) {
  const context = useFormContext()
  // Read on each use: the fields are there once the form has its values.
  const form = (): FormFieldsContext => {
    const fields = context?.fields
    if (!fields) throw new Error('Not in a form of model fields')
    return fields
  }
  const fields = computed(() => {
    const wanted = keys()
    if (!wanted) return form().fields
    const byKey = new Map(form().fields.map((field) => [field.key, field]))
    return wanted.map((key) => {
      const field = byKey.get(key)
      if (!field) throw new Error(`The form has no field '${key}'`)
      return field
    })
  })
  return { form, fields }
}

/** The props of `AdvancedFields` around the fields of the given keys. */
export function useSettingsPanel(keys: () => readonly string[]) {
  const { form, fields } = useSettingsLayout(keys)
  return computed(() => {
    const { values, errors, hidden, holding, isCustomized } = form()
    const shown = shownFields(fields.value, { values, errors, hidden })
    return panelState(
      shown.map((field) => field.key),
      { values, ...holding },
      isCustomized
    )
  })
}
