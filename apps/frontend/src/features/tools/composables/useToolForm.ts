import { computed, toRef } from 'vue'
import { useDraft } from '@/features/app/composables/useDraft'
import { useFieldErrors } from '@/features/app/composables/useFieldErrors'
import { useLiveChecks } from '@/features/app/composables/useLiveChecks'
import type { FormValidator } from '@/features/app/validation/formValidator'
import type { ModelValue, ModelValues } from '@/lib/modelForm'

/** What a tool's slice offers its form. */
export interface ToolFormSource {
  defaults: ModelValues | null
  /** The form the shown result came from, where the tool keeps one. */
  lastForm?: ModelValues | null
  /** The firewall's messages by field. */
  validations: Record<string, string>
  /** The form's own checks: `modelValidator` with the model's generated rules. */
  validator: FormValidator<ModelValues>
}

/**
 * The script of a tool's form, as `SettingsForm` and `useRecordDrawer` do it:
 * the draft (seeded once from the last run's form, else the defaults), the
 * firewall's messages (`useFieldErrors`) and the form's own checks as the user
 * types (`useLiveChecks`). While a check fails, `invalid` keeps submit disabled.
 */
export function useToolForm(tool: ToolFormSource, run: (form: ModelValues) => void) {
  const seed = computed(() => tool.lastForm ?? tool.defaults)
  const { draft } = useDraft(seed)
  const answered = useFieldErrors(
    draft,
    toRef(() => tool.validations)
  )
  const live = useLiveChecks(draft, seed, () => tool.validator)
  const errors = computed(() => ({ ...answered.errors.value, ...live.errors.value }))

  function update(key: string, value: ModelValue) {
    if (draft.value) draft.value = { ...draft.value, [key]: value }
  }

  function submit() {
    if (!draft.value || live.invalid.value) return
    answered.markSubmitted()
    run(draft.value)
  }

  return {
    draft,
    /** For the fields: the firewall's messages and the checks'. */
    errors,
    /** For the summary: what the firewall refused. */
    rejected: answered.errors,
    required: live.required,
    valid: live.valid,
    invalid: live.invalid,
    update,
    submit,
  }
}
