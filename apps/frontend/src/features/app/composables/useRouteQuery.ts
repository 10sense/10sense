import { computed, type WritableComputedRef } from 'vue'
import {
  useRoute,
  useRouter,
  type LocationQueryRaw,
  type RouteLocationNormalizedLoaded,
  type Router,
} from 'vue-router'

/** How a parameter of the query is read and written. */
interface QueryFormat<T> {
  /** From its values in the URL: none when it is absent, several when it is repeated. */
  parse(values: string[]): T
  /** To its value, or values, in the URL. Nothing, '' or [] removes it. */
  format(value: T): string | string[] | undefined
}

/**
 * The query of the write that is still under way, by the route it started from:
 * once the page has another route it no longer counts.
 */
const underWay = new WeakMap<RouteLocationNormalizedLoaded, LocationQueryRaw>()

/**
 * Puts a change in the query. The route has it only when its navigation is
 * done, so a write before that starts from the one under way, which it cancels.
 */
async function write(router: Router, change: LocationQueryRaw) {
  const from = router.currentRoute.value
  const query = { ...(underWay.get(from) ?? from.query), ...change }
  underWay.set(from, query)
  try {
    await router.replace({ query })
  } finally {
    if (underWay.get(from) === query) underWay.delete(from)
  }
}

const plain: QueryFormat<string> = { parse: ([value = '']) => value, format: (value) => value }

/**
 * One parameter of the URL's query as state, such as a list's filter:
 *
 *     const any = useRouteQuery<boolean>('any', {
 *       parse: ([value]) => value === '1',
 *       format: (value) => (value ? '1' : undefined),
 *     })
 *
 * Without a format it is a string, '' when absent. A write replaces the history
 * entry and keeps the other parameters. Several may be written in a row.
 *
 * Not `@vueuse/router`'s function of that name, which has other options.
 */
export function useRouteQuery(name: string): WritableComputedRef<string>
export function useRouteQuery<T>(name: string, as: QueryFormat<T>): WritableComputedRef<T>
export function useRouteQuery(
  name: string,
  as: QueryFormat<unknown> = plain as QueryFormat<unknown>
) {
  const route = useRoute()
  const router = useRouter()
  return computed({
    get: () => as.parse([route.query[name] ?? []].flat().filter((value) => value !== null)),
    set: (value) => {
      const text = as.format(value)
      void write(router, { [name]: text?.length ? text : undefined })
    },
  })
}
