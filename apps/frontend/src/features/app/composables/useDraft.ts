import { ref, watch, type Ref } from 'vue'

/**
 * A local, editable copy of a store value. It is seeded once, when `source`
 * first holds a value, so later store updates never overwrite the user's
 * edits. `reset()` drops the draft and seeds again from the current value.
 */
export function useDraft<T extends object>(source: Ref<T | null | undefined>) {
  const draft = ref<T | null>(null) as Ref<T | null>

  function seed(value: T | null | undefined) {
    if (value && !draft.value) draft.value = { ...value }
  }
  watch(source, seed, { immediate: true })

  function reset() {
    draft.value = null
    seed(source.value)
  }

  return { draft, reset }
}
