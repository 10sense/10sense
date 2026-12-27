import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { readOnly } from './firewall'

/**
 * Finds the app's pages by following its own links from the start page, and
 * writes them to `src/routes.json`, and the links to single records (kept for
 * a later pass) to `.recordings/records.json`. Against the dev firewall: what the
 * navigation offers depends on what is installed there.
 */

/** A link to one record: an id, a UUID, or what follows `edit`, `view` and the like. */
const RECORD = /\/(edit|view|detail|details|show)\/|\/[0-9a-f]{8}-[0-9a-f]{4}-|\/\d+(\/|$)|%|[?#]/

/** How many pages are read at once. */
const PAGES = 8

test('inventory', async ({ context }) => {
  test.setTimeout(30 * 60_000)
  const routes = new Set<string>()
  const records = new Set<string>()
  const seen = new Set<string>(['/'])
  const queue = ['/']
  const refused: string[] = []

  /** The page's links, read again when a late redirect replaces the page meanwhile. */
  async function linksOf(page: Page): Promise<string[]> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await page.evaluate(() =>
          [...document.querySelectorAll('a[href^="/"]')].map((a) => a.getAttribute('href')!)
        )
      } catch (error) {
        if (attempt === 3) throw error
        await page.waitForTimeout(1000)
      }
    }
  }

  let busy = 0
  async function crawl() {
    const page = await context.newPage()
    const blocked = await readOnly(page)
    for (;;) {
      const path = queue.shift()
      if (path === undefined) {
        // Another page may still find links.
        if (busy === 0) break
        await page.waitForTimeout(200)
        continue
      }
      busy++
      try {
        await page.goto(path)
        // The navigation and a list's first row show once the page's data is there;
        // a page that polls never falls quiet.
        await page.waitForLoadState('networkidle', { timeout: 4000 }).catch(() => undefined)
        await page.waitForTimeout(500)
        const links = await linksOf(page)
        // Where a redirect led: a section's first page, or the start page for a path that is none.
        const landed = new URL(page.url()).pathname
        seen.add(landed)
        routes.add(landed)
        for (const link of links) {
          if (seen.has(link)) continue
          seen.add(link)
          if (RECORD.test(link)) records.add(link)
          else queue.push(link)
        }
      } finally {
        busy--
      }
    }
    refused.push(...blocked)
    await page.close()
  }

  await Promise.all(Array.from({ length: PAGES }, crawl))

  const sorted = (paths: Set<string>) => [...paths].sort()
  const write = (file: string, value: unknown) => {
    const path = join(import.meta.dirname, file)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, JSON.stringify(value, null, 2) + '\n')
  }
  write('routes.json', { routes: sorted(routes) })
  // The firewall's own records by their ids: local only, with the recordings.
  write('../.recordings/records.json', sorted(records))
  expect(refused, 'a page tried to change the firewall').toEqual([])
})
