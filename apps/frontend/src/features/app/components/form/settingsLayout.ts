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

/** The form around, and its fields of the given keys, in that order. */
export function useSettingsLayout(keys: () => readonly string[]) {
  const context = useFormContext()
  // Read on each use: the fields are there once the form has its values.
  const form = (): FormFieldsContext => {
    const fields = context?.fields
    if (!fields) throw new Error('Not in a form of model fields')
    return fields
  }
  const fields = computed(() => {
    const byKey = new Map(form().fields.map((field) => [field.key, field]))
    return keys().map((key) => {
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
