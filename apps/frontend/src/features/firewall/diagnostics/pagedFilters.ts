import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { watchDebounced } from '@vueuse/core'
import type { PagedSlice } from '@/store/slices'

/** A list the firewall pages, searched and filtered by a rule: its store's state. */
interface FilteredList {
  /** Words the firewall searches for. */
  search: string
  /** The rule's label, empty for every rule: set from the URL. */
  rule: string
}

/**
 * The search and the rule of a list the firewall pages (States, Sessions).
 * The rule is in the URL (`?rule=<label>`, upstream's `#<label>`). The table
 * asks for the page it shows (`update:options`, `page`): another rule or
 * search starts again on the first page.
 */
export function usePagedFilters(store: FilteredList, list: PagedSlice<unknown>) {
  const route = useRoute()
  const router = useRouter()
  const rule = computed({
    get: () => (typeof route.query.rule === 'string' ? route.query.rule : ''),
    set: (label: string) =>
      void router.replace({ query: { ...route.query, rule: label || undefined } }),
  })

  const page = ref(1)
  const restart = () => (page.value === 1 ? void list.reload() : (page.value = 1))
  watch(
    rule,
    (label, before) => {
      store.rule = label
      if (before !== undefined) restart()
    },
    { immediate: true }
  )
  watchDebounced(() => store.search, restart, { debounce: 400 })

  /** Searched, or by a rule. */
  const filtered = computed(() => store.search.trim() !== '' || rule.value !== '')
  /** A search or a rule without matches keeps the table, and its filters. */
  const empty = computed(() => (filtered.value && list.empty !== null ? false : list.empty))

  return { rule, page, filtered, empty }
}
