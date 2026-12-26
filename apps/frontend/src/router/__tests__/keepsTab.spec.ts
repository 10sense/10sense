import { expect, it } from 'vitest'
import { createMemoryHistory, createRouter, loadRouteLocation } from 'vue-router'
import { keepsTab } from '@/features/app/leaveGuard'
import { firewallPaths } from '@/features/firewall/paths'
import { servicesPaths } from '@/features/services/paths'
import { settingsPaths } from '@/features/settings/paths'
import { routes } from '..'

// On the app's own routes: whether a tab's form survives a navigation depends on
// how a tab and its drawers share their components.
const router = createRouter({ history: createMemoryHistory(), routes })

/** The route as the guard sees it: its lazy components are loaded. */
const load = (path: string) => loadRouteLocation(router.resolve(path))
const keeps = async (from: string, to: string) => keepsTab(await load(to), await load(from))

// The tabs with both a settings form and drawers.
it.each([servicesPaths.unboundAcls, servicesPaths.unboundForwarding, firewallPaths.natSourceNat])(
  '%s stays under its drawers',
  async (tab) => {
    expect(await keeps(tab, `${tab}/create`)).toBe(true)
    expect(await keeps(`${tab}/create`, tab)).toBe(true)
    expect(await keeps(tab, `${tab}/edit/a`)).toBe(true)
    expect(await keeps(`${tab}/edit/a`, `${tab}/edit/b`)).toBe(true)
  }
)

it.each([
  ['another tab of the page', servicesPaths.unboundAcls, servicesPaths.unboundOverrides],
  ['a drawer over it', servicesPaths.unboundAcls, `${servicesPaths.unboundOverrides}/create`],
  ['another page', servicesPaths.unboundAcls, settingsPaths.generalIdentity],
  ['a page without a frame', servicesPaths.unboundAcls, '/dashboard'],
  // The tabs share their component.
  ['a tab of the same view', firewallPaths.settingsFilter, firewallPaths.settingsNat],
])('a tab goes when the navigation leads to %s', async (_, from, to) => {
  expect(await keeps(from, to)).toBe(false)
})
