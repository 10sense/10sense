import { computed, onScopeDispose, ref, watch, type ComputedRef, type Ref } from 'vue'
import type { EditorSlice } from '@/store/slices'
import type { FormDrawerBinding } from '../components/editorDrawer'
import type { SaveFlags } from '../components/saveState'
import { useCloseAfter } from './useCloseAfter'
import { useFormChecks } from './useFormChecks'
import type { FormFieldsContext } from '../components/form/settingsLayout'

export interface EditorDraftOptions<Form, Detail> {
  /** The store's editor. */
  editor: EditorSlice<Form, Detail>
  /** The record in the drawer's route; undefined to create one. */
  id: () => string | undefined
  /** Route of the list, as in `FormDrawer`. */
  closeTo: string
  /** Where a save goes, read once it is accepted; `closeTo` by default. */
  next?: () => string
  /** As in `useFieldErrors`. */
  dependsOn?: Partial<Record<keyof Form & string, (keyof Form & string)[]>>
  /**
   * Fields that do not apply to the draft, which the form's and the firewall's
   * checks and the save leave out (see `EditorSlice.save`).
   */
  skip?: () => readonly string[]
  /** The form's model fields, as in `useFormChecks`. */
  fields?: () => FormFieldsContext | undefined
}

export interface EditorDraft<Form> {
  /**
   * The values being edited, for `v-model`. null until the record has loaded.
   * A shallow copy: replace an array in it, don't change it in place.
   */
  draft: Ref<Form | null>
  /**
   * The field messages to show: the firewall's answer to a save, the form's own
   * checks as the user types and, where the store has it, the firewall's own
   * checks shortly after (`EditorSlice.verify`).
   */
  errors: ComputedRef<Record<string, string>>
  /** The fields that must have a value, given the others (see `FormValidator`). */
  required: ComputedRef<readonly string[]>
  /** The messages and required fields that open a closed panel (see `useFormChecks`' `holding`). */
  holding: ComputedRef<{ errors: Record<string, string>; required: readonly string[] }>
  /** The changed fields that pass their checks (see `useLiveChecks`). */
  valid: ComputedRef<readonly string[]>
  /** A check fails, the form's or the firewall's: Save stays disabled. */
  invalid: ComputedRef<boolean>
  /** A change waits for the firewall's answer: Save waits too. */
  pending: ComputedRef<boolean>
  /**
   * The user has unsaved edits: a value differs from the record as loaded, or
   * a field holds text it cannot take. false until loaded.
   */
  dirty: ComputedRef<boolean>
  /** The user has tried to save while a check failed, since the record loaded (see `useFormChecks`). */
  attempted: Readonly<Ref<boolean>>
  /**
   * What the form knows about its Save, for the `save` of a `FormDrawer`
   * (`drawer` passes it). It is `clean` without edits: a new record is as it
   * opened, with its defaults only, unless it opened with values of its context
   * (`seeded`, see `ModelDetail`).
   */
  saveFlags: ComputedRef<Omit<SaveFlags, 'busy'>>
  /** Saves the draft, then closes the drawer. */
  save(): Promise<void>
  /** Closes the drawer after another action, such as a removal. See `useCloseAfter`. */
  closeAfter(action: () => Promise<boolean>): Promise<void>
  /**
   * The props of the drawer, an `FormDrawer` whose form's element id is `formId`:
   * `<FormDrawer v-bind="record.drawer('thing-form')" :title>`.
   */
  drawer(formId: string): FormDrawerBinding
}

/**
 * The script of a drawer that edits or creates a record, on an `FormDrawer`:
 * loads the record of the route, keeps the draft and saves it. An answer of the
 * firewall that arrives late, after the user has left the drawer or opened
 * another record, neither changes the draft nor takes them elsewhere; that a save
 * failed is then a notification.
 */
export function useEditorDraft<
  Form extends object,
  Detail extends { id: string | null; form: Form; seeded?: boolean },
>({
  editor,
  id,
  closeTo,
  next,
  dependsOn,
  skip = () => [],
  fields,
}: EditorDraftOptions<Form, Detail>): EditorDraft<Form> {
  const closeAfter = useCloseAfter(closeTo)
  const draft = ref(null) as Ref<Form | null>
  // Provides the fields' state by name, and `dirty` to the drawer's guard.
  const checks = useFormChecks({
    values: draft,
    saved: () => editor.detail?.form,
    validator: () => editor.validator,
    verify: () => editor.verify,
    validations: computed(() => editor.validations),
    dependsOn,
    skip,
    fields,
    stored: () => editor.detail?.id != null,
  })

  /** Counts the loads: only the newest one fills the draft. */
  let loads = 0
  async function load(current: string | undefined) {
    const call = ++loads
    draft.value = null
    await editor.open(current)
    // Once stale, `editor.detail` may be that of another record.
    if (call === loads && editor.detail) draft.value = { ...editor.detail.form }
  }
  watch(id, load, { immediate: true })

  onScopeDispose(() => {
    loads++
    editor.close()
  })

  const saveFlags = computed(() => ({
    clean: !checks.dirty.value && !editor.detail?.seeded,
    verifying: checks.pending.value,
    invalid: checks.invalid.value,
  }))

  async function save() {
    const form = draft.value
    if (!form || editor.saving || checks.pending.value) return
    checks.markSubmitted()
    await closeAfter(() => editor.save(form, skip()), next)
  }

  return {
    draft,
    errors: checks.errors,
    required: checks.required,
    holding: checks.holding,
    valid: checks.valid,
    invalid: checks.invalid,
    pending: checks.pending,
    dirty: checks.dirty,
    attempted: checks.attempted,
    saveFlags,
    save,
    closeAfter,
    drawer: (formId) => ({
      closeTo,
      formId,
      editor,
      save: saveFlags.value,
      // draft is null for a moment after the record has loaded.
      ready: draft.value !== null,
      onSubmit: () => void save(),
    }),
  }
}
