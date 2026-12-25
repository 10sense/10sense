import { computed, inject, type InjectionKey } from 'vue'
import type { ModelDefaults } from '@shared/api/modelRules'
import type { ModelField, ModelOptions, ModelValues } from '@/lib/modelForm'
import { isCustomized } from './isCustomized'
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

/** What `SettingsForm` gives the `SettingsFields`, `SettingsPanel` and `SettingsPanelCard` in it. */
export interface SettingsLayoutContext {
  readonly model: SettingsModel | undefined
  readonly idPrefix: string
  readonly values: ModelValues
  readonly options: ModelOptions
  /** The model's `hidden` keys, for the values as they are. */
  readonly hidden: readonly string[]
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
  return { form, model, fields }
}

/** The props of `AdvancedFields` around the fields of the given keys. */
export function useSettingsPanel(keys: () => readonly string[]) {
  const { form, model, fields } = useSettingsLayout(keys)
  return computed(() => {
    const { values, errors, required, hidden } = form
    const shown = shownFields(fields.value, { values, errors, hidden })
    const byKey = new Map(shown.map((field) => [field.key, field]))
    const { defaults } = model
    return panelState([...byKey.keys()], { values, errors, required }, (key) =>
      defaults ? isCustomized(byKey.get(key)!, values, defaults) : false
    )
  })
}
