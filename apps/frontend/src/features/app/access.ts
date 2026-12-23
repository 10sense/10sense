import type { RouteLocationNormalized, Router, RouteRecordRaw } from 'vue-router'
import { useSessionStore } from '@/store/sessionStore'
import { isPathUnder } from './sections'

/**
 * What a page needs from the firewall: URLs of which the user must have all. In a
 * list within it, one is enough.
 */
export type PageNeeds = readonly (string | readonly string[])[]

/**
 * What the pages need, by path. It holds for everything under the path (tabs,
 * drawers), unless a longer path says otherwise. A URL is one that the page cannot
 * load without, not all it can write or does without, or the legacy page's whose
 * privilege its endpoint asks for.
 */
export type AccessMap = Record<string, PageNeeds>

/** The URL a log viewer reads (`LogViewer`'s `service`). */
export const logUrl = (service: string) => `/api/diagnostics/log/core/${service}`

/** The full path of a record: a child's may be relative. */
export const fullPath = (parent: string, path: string) =>
  path.startsWith('/') ? path : `${parent}/${path}`.replace(/^\/\//, '/').replace(/(.)\/$/, '$1')

/** The routes with `meta.access` from the map, on the records that show a page. */
export function withAccess(
  access: AccessMap,
  routes: RouteRecordRaw[],
  parent = ''
): RouteRecordRaw[] {
  return routes.map((route) => {
    const path = fullPath(parent, route.path)
    if (route.children?.length) {
      return { ...route, children: withAccess(access, route.children, path) } as RouteRecordRaw
    }
    const key = Object.keys(access)
      .filter((prefix) => isPathUnder(path, prefix))
      .reduce((best, prefix) => (prefix.length > best.length ? prefix : best), '')
    return key
      ? ({ ...route, meta: { ...route.meta, access: access[key] } } as RouteRecordRaw)
      : route
  })
}

interface Page {
  path: string
  access: PageNeeds
}

/** The paths of the pages in the routes' order, each page's own first tab first. */
function pagePaths(routes: readonly RouteRecordRaw[], parent = ''): string[] {
  return routes.flatMap((route) => {
    const path = fullPath(parent, route.path)
    if (!route.children?.length) return route.redirect || path.includes(':') ? [] : [path]
    const first = typeof route.redirect === 'string' ? [route.redirect] : []
    return [...first, ...pagePaths(route.children, path)]
  })
}

const known = new WeakMap<Router, Page[]>()

function pagesOf(router: Router): Page[] {
  let pages = known.get(router)
  if (!pages) {
    pages = pagePaths(router.options.routes).map((path) => ({
      path,
      access: router.resolve(path).meta.access ?? [],
    }))
    known.set(router, pages)
  }
  return pages
}

/** Which of the router's pages the signed-in user can open. The firewall enforces it anyway. */
export function pageAccess(router: Router) {
  const session = useSessionStore()
  const permitted = (access: PageNeeds) =>
    access.every((need) => (typeof need === 'string' ? session.can(need) : need.some(session.can)))
  const pagesUnder = (path: string) =>
    pagesOf(router).filter((page) => isPathUnder(page.path, path))
  const opens = (path: string) => {
    const pages = pagesUnder(path)
    return pages.length === 0 || pages.some((page) => permitted(page.access))
  }

  return {
    /** Whether the user can open this page. */
    allows: (route: Pick<RouteLocationNormalized, 'meta'>) => permitted(route.meta.access ?? []),
    /** Whether the user can open the page, or any page of the section, at the path. */
    opens,
    /** As `opens`, for a tab: one that is a page itself does not stand for those under it. */
    opensTab(path: string): boolean {
      const page = pagesOf(router).find((page) => page.path === path)
      return page ? permitted(page.access) : opens(path)
    },
    /** The first page at or under the path that the user can open. */
    firstPage: (path: string) => pagesUnder(path).find((page) => permitted(page.access))?.path,
  }
}
