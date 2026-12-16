import { computed, ref, type Ref } from 'vue'
import { useMessage } from '@/lib/useMessage'
import type { Message } from '@shared/i18n/message'
import { isSame } from './isSame'

/**
 * Validation messages as shown on a form, the firewall's or the form's own
 * checks' (translated here): a field's message hides as
 * soon as the field differs from what was submitted, and comes back with the
 * next rejected save. Call `markSubmitted()` right before saving.
 *
 * `dependsOn` lists, per field, other fields its validation depends on
 * (e.g. a network that must match the gateway's IP version): editing any of
 * them hides the message too.
 */
export function useFieldErrors<F extends object>(
  draft: Ref<F | null>,
  validations: Ref<Record<string, string | Message>>,
  dependsOn: Partial<Record<keyof F & string, (keyof F & string)[]>> = {}
) {
  const { render } = useMessage()
  const submitted = ref<F | null>(null) as Ref<F | null>

  function markSubmitted() {
    submitted.value = draft.value ? { ...draft.value } : null
  }

  const errors = computed(() => {
    const shown: Record<string, string> = {}
    const now = draft.value as Record<string, unknown> | null
    const then = submitted.value as Record<string, unknown> | null
    const edited = (field: string) =>
      !!now && !!then && field in now && !isSame(now[field], then[field])
    for (const [field, message] of Object.entries(validations.value)) {
      const related = (dependsOn as Record<string, string[] | undefined>)[field] ?? []
      if (![field, ...related].some(edited)) {
        shown[field] = typeof message === 'string' ? message : render(message)
      }
    }
    return shown
  })

  return { errors, markSubmitted }
}
