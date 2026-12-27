import { existsSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'
import type { Page } from '@playwright/test'

/** The app as `pnpm build:app` built it. */
const BUILD = join(import.meta.dirname, '..', '.app')
const INDEX = join(BUILD, 'index.html')

/** Where the built app seems to be served. Nothing listens there: `serveBuild` answers. */
export const BUILD_URL = 'http://localhost:4173'

/** A dev server to test instead of the build: slower, but with Vue's warnings. */
export const DEV_URL = process.env.E2E_BASE_URL

export const hasBuild = () => existsSync(INDEX)

/**
 * Answers the page's requests for the app itself from the build on disk, so
 * that a case needs no server. A path without an extension is a route of the
 * app: the index page.
 */
export async function serveBuild(page: Page, onRequest: () => void = () => {}) {
  await page.route(
    (url) => url.origin === BUILD_URL && !url.pathname.startsWith('/api/'),
    (route) => {
      // A view is fetched when its route is first shown: the page is not idle yet.
      onRequest()
      const { pathname } = new URL(route.request().url())
      const path = extname(pathname) ? join(BUILD, normalize(pathname)) : INDEX
      if (!path.startsWith(BUILD) || !existsSync(path)) return route.fulfill({ status: 404 })
      return route.fulfill({ path })
    }
  )
}
