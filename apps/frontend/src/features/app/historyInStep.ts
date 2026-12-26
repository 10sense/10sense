import {
  isNavigationFailure,
  NavigationFailureType,
  type RouteLocationNormalized,
  type Router,
} from 'vue-router'

/**
 * Keeps the browser's history where the page is. A back or forward that another
 * navigation cancels has moved the history already, and the router leaves it
 * there: right when the other one goes through, as the page then follows. When
 * that one fails, the router puts back its own step only; the steps before it
 * are put back here.
 */
export function keepHistoryInStep(router: Router): void {
  const { history } = router.options
  /** The order navigations started in. */
  const started = new WeakMap<RouteLocationNormalized, number>()
  let starts = 0
  /** How far the history has moved, and how far the page has followed. */
  let moved = 0
  let shown = 0
  /** The step of the back or forward that has just happened, for the navigation it starts. */
  let step = 0
  /** The step a back or forward navigation came by, and where the history then was. */
  const steps = new WeakMap<RouteLocationNormalized, { step: number; at: string }>()
  history.listen((_to, _from, { delta }) => {
    moved += delta
    step = delta
  })
  router.beforeEach((to) => {
    started.set(to, ++starts)
    if (step) steps.set(to, { step, at: history.location })
    step = 0
  })
  const putBack = () => {
    if (moved !== shown) router.go(shown - moved)
  }
  const failed = (to: RouteLocationNormalized) => {
    // One that started before the latest: that one decides.
    if ((started.get(to) ?? starts) < starts) return
    const own = steps.get(to)
    if (!own) return putBack()
    // Its own step the router puts back. A browser does that after this, and
    // counts a second step from where it still is: wait for the first.
    moved -= own.step
    if (history.location !== own.at) return putBack()
    const latest = starts
    window.addEventListener('popstate', () => latest === starts && putBack(), { once: true })
  }
  router.afterEach((to, _from, failure) => {
    if (!failure) shown = moved
    else if (!isNavigationFailure(failure, NavigationFailureType.cancelled)) failed(to)
  })
  router.onError((_error, to) => failed(to))
}
