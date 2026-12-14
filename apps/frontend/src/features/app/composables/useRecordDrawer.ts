import { computed, onScopeDispose, ref, watch, type ComputedRef, type Ref } from 'vue'
import type { EditorSlice } from '@/store/slices'
import { useCloseAfter } from './useCloseAfter'
import { useFieldErrors } from './useFieldErrors'
import { useLiveChecks } from './useLiveChecks'
import { useRemoteChecks } from './useRemoteChecks'

export interface RecordDrawerOptions<Form, Detail> {
  /** The store's editor. */
  editor: EditorSlice<Form, Detail>
  /** The record in the drawer's route; undefined to create one. */
  id: () => string | undefined
  /** Route of the list, as in `DetailForm`. */
  closeTo: string
  /** Where a save goes, read once it is accepted; `closeTo` by default. */
  next?: () => string
  /** As in `useFieldErrors`. */
  dependsOn?: Partial<Record<keyof Form & string, (keyof Form & string)[]>>
  /** Fields that do not apply to the draft, which the form's and the firewall's checks leave out. */
  skip?: () => readonly string[]
}

export interface RecordDrawer<Form> {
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
  /** The changed fields that pass their checks (see `useLiveChecks`). */
  valid: ComputedRef<readonly string[]>
  /** A check fails, the form's or the firewall's: Save stays disabled. */
  invalid: ComputedRef<boolean>
  /** A change waits for the firewall's answer: Save waits too. */
  pending: ComputedRef<boolean>
  /** Saves the draft, then closes the drawer. */
  save(): Promise<void>
  /** Closes the drawer after another action, such as a removal. See `useCloseAfter`. */
  closeAfter(action: () => Promise<boolean>): Promise<void>
}

/**
 * The script of a drawer that edits or creates a record, on a `DetailForm`:
 * loads the record of the route, keeps the draft and saves it. An answer of the
 * firewall that arrives late, after the user has left the drawer or opened
 * another record, neither changes the draft nor takes them elsewhere; that a save
 * failed is then a notification.
 */
export function useRecordDrawer<
  Form extends object,
  Detail extends { id: string | null; form: Form },
>({
  editor,
  id,
  closeTo,
  next,
  dependsOn,
  skip = () => [],
}: RecordDrawerOptions<Form, Detail>): RecordDrawer<Form> {
  const closeAfter = useCloseAfter(closeTo)
  const draft = ref(null) as Ref<Form | null>
  const answered = useFieldErrors(
    draft,
    computed(() => editor.validations),
    dependsOn
  )
  const live = useLiveChecks(
    draft,
    () => editor.detail?.form,
    () => editor.validator,
    skip
  )
  const remote = useRemoteChecks(
    draft,
    () => editor.detail?.form,
    () => editor.verify,
    skip
  )
  const errors = computed(() => ({
    ...answered.errors.value,
    ...live.errors.value,
    ...remote.errors.value,
  }))

  watch(
    id,
    async (current, _, onCleanup) => {
      let isStale = false
      onCleanup(() => (isStale = true))
      draft.value = null
      await editor.open(current)
      // Once stale, `editor.detail` may be that of another record.
      if (!isStale && editor.detail) draft.value = { ...editor.detail.form }
    },
    { immediate: true }
  )

  onScopeDispose(() => editor.close())

  async function save() {
    const form = draft.value
    if (!form || editor.saving) return
    answered.markSubmitted()
    await closeAfter(() => editor.save(form), next)
  }

  return {
    draft,
    errors,
    required: computed(() => [...new Set([...live.required.value, ...remote.required.value])]),
    valid: computed(() =>
      [...new Set([...live.valid.value, ...remote.valid.value])].filter(
        (field) => errors.value[field] === undefined
      )
    ),
    invalid: computed(() => live.invalid.value || remote.invalid.value),
    pending: computed(() => remote.pending.value),
    save,
    closeAfter,
  }
}
