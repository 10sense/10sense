import { computed } from 'vue'
import { useRoute } from 'vue-router'

/** The current route's `id` param (the open drawer's record), else null. */
export function useCurrentId() {
  const route = useRoute()
  return computed(() => (typeof route.params.id === 'string' ? route.params.id : null))
}
