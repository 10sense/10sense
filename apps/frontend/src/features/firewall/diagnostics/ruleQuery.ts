import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

/**
 * The rule a list is filtered by, in the URL (`?rule=<label>`, upstream's
 * `#<label>`): empty for every rule.
 */
export function useRuleQuery() {
  const route = useRoute()
  const router = useRouter()
  return computed({
    get: () => (typeof route.query.rule === 'string' ? route.query.rule : ''),
    set: (rule: string) =>
      void router.replace({ query: { ...route.query, rule: rule || undefined } }),
  })
}
