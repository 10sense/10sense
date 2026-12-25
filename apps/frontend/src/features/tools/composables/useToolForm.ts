import { computed, toRef } from 'vue'
import { useDraft } from '@/features/app/composables/useDraft'
import { useFormChecks } from '@/features/app/composables/useFormChecks'
import type { FormValidator } from '@/features/app/validation/formValidator'
import {
  formFieldsContext,
  type FormFieldsContext,
} from '@/features/app/components/form/settingsLayout'
import type { ModelField, ModelOptions, ModelValue, ModelValues } from '@/lib/modelForm'

/** What a tool's slice offers its form. */
export interface ToolFormSource {
  defaults: ModelValues | null
  /** The options of the form's choices. */
  options?: ModelOptions | null
  /** The form the shown result came from, where the tool keeps one. */
  lastForm?: ModelValues | null
  /** The firewall's messages by field. */
  validations: Record<string, string>
  /** The form's own checks: `modelValidator` with the model's generated rules. */
  validator: FormValidator<ModelValues>
}

/** The tool's fields, which the template places with `SettingsFields`. */
export interface ToolFormModel {
  fields: readonly ModelField[]
  /** Their texts are `<textBase>.fields.<key>`. */
  textBase: string
  /** A field's element has the id `<idPrefix>-<key>`. */
  idPrefix: string
}

/**
 * The script of a tool's form, as `SettingsForm` and `useEditorDraft` do it:
 * the draft (seeded once from the last run's form, else the defaults) and its
 * checks (`useFormChecks`): the firewall's messages and the form's own checks
 * as the user types. While a check fails, `invalid` keeps submit disabled.
 */
export function useToolForm(
  tool: ToolFormSource,
  model: ToolFormModel,
  run: (form: ModelValues) => void
) {
  const seed = computed(() => tool.lastForm ?? tool.defaults)
  const { draft } = useDraft(seed)
  const checks = useFormChecks({
    values: draft,
    saved: seed,
    validator: () => tool.validator,
    verify: () => undefined,
    validations: toRef(() => tool.validations),
    fields: () => (draft.value ? fields : undefined),
  })

  function update(key: string, value: ModelValue) {
    if (draft.value) draft.value = { ...draft.value, [key]: value }
  }

  const fields: FormFieldsContext = formFieldsContext({
    fields: () => model.fields,
    textBase: () => model.textBase,
    idPrefix: () => model.idPrefix,
    values: () => draft.value,
    options: () => tool.options,
    checks,
    update,
  })

  function submit() {
    if (!draft.value || checks.invalid.value) return
    checks.markSubmitted()
    run(draft.value)
  }

  return {
    draft,
    /** For the summary: what the firewall refused. */
    rejected: checks.submitErrors,
    invalid: checks.invalid,
    submit,
  }
}
