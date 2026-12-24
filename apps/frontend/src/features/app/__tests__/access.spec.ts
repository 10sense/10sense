import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, type RouteRecordRaw } from 'vue-router'
import { getJson } from '@/lib/api'
import { access, buildRoutes } from '@/router'
import { useSessionStore } from '@/store/sessionStore'
import { fullPath, pageAccess, withAccess } from '../access'
import { isPathUnder } from '../sections'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), recheck: vi.fn() }))

const component = { template: '<div />' }
const router = createRouter({ history: createMemoryHistory(), routes: buildRoutes(false, true) })

/** Signs in a user with these patterns. */
async function signIn(patterns?: string[]) {
  vi.mocked(getJson).mockResolvedValue({
    username: 'user',
    csrf: 't',
    password_change_required: '0',
    access: patterns,
  })
  await useSessionStore().refresh()
}

beforeEach(() => setActivePinia(createPinia()))

describe('withAccess', () => {
  const routes = withAccess({ '/a': ['/api/a'], '/a/logs': ['/api/log'] }, [
    {
      path: '/a',
      redirect: '/a/list',
      children: [
        { path: 'list', component },
        { path: '/a/list/edit/:id', component, meta: { titleKey: 'dashboard.title' } },
        { path: '/a/logs', component },
      ],
    },
    { path: 'ab', component },
  ])

  it('gives a page the URLs of the longest path it is under', () => {
    const [list, edit, logs] = routes[0]!.children!
    expect(list!.meta).toEqual({ access: ['/api/a'] })
    expect(edit!.meta).toEqual({ titleKey: 'dashboard.title', access: ['/api/a'] })
    expect(logs!.meta).toEqual({ access: ['/api/log'] })
  })

  it('leaves other routes as they are', () => {
    expect(routes[1]!.meta).toBeUndefined()
  })
})

describe("the router's pages", () => {
  /** The full path of each record that shows a page. */
  const paths = (records: readonly RouteRecordRaw[], parent = ''): string[] =>
    records.flatMap((record) => {
      const path = fullPath(parent, record.path)
      if (record.children?.length) return paths(record.children, path)
      return record.redirect ? [] : [path]
    })
  const all = paths(router.options.routes)

  it('declare what they need', () => {
    const keys = Object.keys(access)
    const missing = all.filter(
      (path) => path !== '/login' && !keys.some((key) => isPathUnder(path, key))
    )
    expect(missing).toEqual([])
  })

  it('exist for every declaration', () => {
    const unused = Object.keys(access).filter((key) => !all.some((path) => isPathUnder(path, key)))
    expect(unused).toEqual([])
  })

  it("need URLs that the firewall's API has", () => {
    const spec = readFileSync(
      resolve(__dirname, '../../../../../../openapi/opnsense-core.yaml'),
      'utf8'
    )
    const api = [...spec.matchAll(/^ {2}['"]?(\/[^:'"]+)['"]?:/gm)].map(
      ([, path]) => new RegExp(`^/api${path!.replace(/\{\w+\}/g, '[^/]+')}$`)
    )
    expect(api.length).toBeGreaterThan(500)
    const urls = [...new Set(Object.values(access).flat(2))].filter(
      (url) => url.startsWith('/api/') && !url.startsWith('/api/tensense/')
    )
    expect(urls.filter((url) => !api.some((path) => path.test(url)))).toEqual([])
  })
})

describe('pageAccess', () => {
  it('opens everything to a user with all pages', async () => {
    await signIn(['*'])
    const { opens, allows, firstPage } = pageAccess(router)
    expect(opens('/firewall')).toBe(true)
    expect(allows(router.resolve('/settings/users/users'))).toBe(true)
    expect(firstPage('/firewall/log-files')).toBe('/firewall/log-files/live')
  })

  it('opens everything while the privileges are not known', async () => {
    await signIn()
    expect(pageAccess(router).opens('/firewall')).toBe(true)
  })

  it('opens the pages and sections of a restricted user only', async () => {
    await signIn(['ui/firewall/filter/*', 'api/firewall/filter/*'])
    const { opens, allows, firstPage } = pageAccess(router)
    expect(opens('/firewall')).toBe(true)
    expect(opens('/firewall/rules')).toBe(true)
    expect(opens('/firewall/aliases')).toBe(false)
    expect(opens('/vpn')).toBe(false)
    expect(opens('/dashboard')).toBe(false)
    // Help asks nothing of the firewall.
    expect(opens('/help')).toBe(true)
    expect(allows(router.resolve('/firewall/rules/lan/edit/1'))).toBe(true)
    expect(allows(router.resolve('/firewall/aliases/list/edit/1'))).toBe(false)
    expect(firstPage('/firewall')).toBe('/firewall/rules/all-rules')
    expect(firstPage('/vpn')).toBeUndefined()
  })

  it('leads a user of one network test from Interfaces to that test', async () => {
    await signIn(['api/diagnostics/portprobe/*'])
    const { opens, firstPage } = pageAccess(router)
    expect(opens('/interfaces/tests')).toBe(true)
    expect(opens('/interfaces/packet-capture')).toBe(false)
    expect(firstPage('/interfaces')).toBe('/interfaces/tests/port-probe')
  })

  it('is content with one URL of a list', async () => {
    await signIn(['api/core/system/reboot'])
    expect(pageAccess(router).opens('/power')).toBe(true)
    await signIn(['api/core/system/status'])
    expect(pageAccess(router).opens('/power')).toBe(false)
  })

  it('does not take the pages under a tab for the tab', async () => {
    await signIn(['api/diagnostics/log/core/gateways/*'])
    const { opens, opensTab } = pageAccess(router)
    expect(opens('/routing/gateways')).toBe(true)
    expect(opensTab('/routing/gateways')).toBe(false)
    expect(opensTab('/routing/gateways/logs')).toBe(true)
    // A tab that leads to tabs of its own.
    await signIn(['api/diagnostics/firewall/*'])
    expect(pageAccess(router).opensTab('/firewall/diagnostics/statistics')).toBe(true)
  })

  it("asks for the plugin's URL and the legacy page's", async () => {
    await signIn(['system_general.php*'])
    expect(pageAccess(router).opens('/settings/general')).toBe(false)
    await signIn(['system_general.php*', 'api/tensense/settings/*'])
    expect(pageAccess(router).opens('/settings/general')).toBe(true)
    expect(pageAccess(router).opens('/settings/management')).toBe(false)
  })
})
