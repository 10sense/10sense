/*
 * The URLs of the Settings section and what each must show, whichever phase
 * builds it. This spec constrains every later phase, so the orchestrator owns
 * changes to it: a phase that fails it reports that instead of editing it.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter, RouterView, type RouteRecordRaw } from 'vue-router'
import { createBootstrap } from 'bootstrap-vue-next'
import { i18next } from '@shared/i18n'
import AppShellLayout from '@/features/app/views/AppShellLayout.vue'
import { routes } from '@/router'

// The views load their data when they mount. Here every request stays
// unanswered: this spec is about the routes, whatever a view shows. `lib/api`
// creates its axios instance from these defaults on import.
await vi.hoisted(async () => {
  const { default: axios } = await import('axios')
  axios.defaults.adapter = () => new Promise(() => {})
})

// The URLs, titles and tabs of the approved mock (removed in phase 4.1),
// written out so that this spec outlives it.
const pages: { path: string; title: string; tabs: [path: string, label: string][] }[] = [
  {
    path: '/settings/general',
    title: 'General',
    tabs: [
      ['/settings/general/identity', 'Identity'],
      ['/settings/general/network', 'Network & DNS'],
      ['/settings/general/appearance', 'Appearance'],
    ],
  },
  {
    path: '/settings/management',
    title: 'Management access',
    tabs: [
      ['/settings/management/web', 'Web GUI'],
      ['/settings/management/ssh', 'SSH'],
      ['/settings/management/console', 'Console'],
    ],
  },
  {
    path: '/settings/hardware',
    title: 'Hardware',
    tabs: [
      ['/settings/hardware/performance', 'Performance & power'],
      ['/settings/hardware/storage', 'Storage'],
      ['/settings/hardware/tunables', 'Tunables'],
    ],
  },
  {
    path: '/settings/logging',
    title: 'Logging',
    tabs: [
      ['/settings/logging/local', 'Local'],
      ['/settings/logging/remote', 'Remote'],
      ['/settings/logging/statistics', 'Statistics'],
    ],
  },
  {
    path: '/settings/high-availability',
    title: 'High availability',
    tabs: [
      ['/settings/high-availability/status', 'Status'],
      ['/settings/high-availability/configuration', 'Configuration'],
    ],
  },
  {
    path: '/settings/users',
    title: 'Users',
    tabs: [
      ['/settings/users/users', 'Users'],
      ['/settings/users/groups', 'Groups'],
      ['/settings/users/privileges', 'Privileges'],
    ],
  },
  {
    path: '/settings/authentication',
    title: 'Authentication',
    tabs: [
      ['/settings/authentication/servers', 'Servers'],
      ['/settings/authentication/policy', 'Policy'],
      ['/settings/authentication/tester', 'Tester'],
    ],
  },
  {
    path: '/settings/certificates',
    title: 'Certificates',
    tabs: [
      ['/settings/certificates/authorities', 'Authorities'],
      ['/settings/certificates/certificates', 'Certificates'],
      ['/settings/certificates/revocation', 'Revocation'],
      ['/settings/certificates/trust-store', 'Trust store'],
    ],
  },
  {
    path: '/settings/updates',
    title: 'Firmware',
    tabs: [
      ['/settings/updates/status', 'Updates'],
      ['/settings/updates/plugins', 'Plugins'],
      ['/settings/updates/packages', 'Packages'],
      ['/settings/updates/audit', 'Audit'],
      ['/settings/updates/settings', 'Settings'],
    ],
  },
  {
    path: '/settings/backup',
    title: 'Backup & recovery',
    tabs: [
      ['/settings/backup/backups', 'Backups'],
      ['/settings/backup/history', 'History'],
      ['/settings/backup/snapshots', 'Snapshots'],
    ],
  },
  { path: '/settings/scheduled-tasks', title: 'Scheduled tasks', tabs: [] },
  {
    path: '/settings/activity',
    title: 'Activity',
    tabs: [
      ['/settings/activity/processes', 'Processes'],
      ['/settings/activity/statistics', 'Statistics'],
    ],
  },
  { path: '/settings/crash-reports', title: 'Crash reports', tabs: [] },
]

/** Lists with a create drawer, and its title. */
const creates = {
  '/settings/hardware/tunables': 'Add tunable',
  '/settings/logging/remote': 'Add destination',
  '/settings/users/users': 'Add user',
  '/settings/users/groups': 'Add group',
  '/settings/authentication/servers': 'Add server',
  '/settings/certificates/authorities': 'Add authority',
  '/settings/certificates/certificates': 'Add certificate',
  '/settings/backup/snapshots': 'Add snapshot',
  '/settings/scheduled-tasks': 'Add job',
}

/** Lists whose rows open a drawer. */
const edits = [
  '/settings/hardware/tunables',
  '/settings/logging/remote',
  '/settings/logging/statistics',
  '/settings/high-availability/status',
  '/settings/users/users',
  '/settings/users/groups',
  '/settings/users/privileges',
  '/settings/certificates/authorities',
  '/settings/certificates/certificates',
  '/settings/certificates/revocation',
  '/settings/updates/status',
  '/settings/updates/plugins',
  '/settings/updates/packages',
  '/settings/backup/history',
  '/settings/backup/snapshots',
  '/settings/scheduled-tasks',
  '/settings/activity/processes',
  '/settings/activity/statistics',
]

/** Lists with filters in the shell's context panel. */
const filtered = ['/settings/users/privileges']

/** The file of each tab, relative to `features/settings`. */
const viewFiles = {
  '/settings/general/identity': 'views/general/IdentityView.vue',
  '/settings/general/network': 'views/general/NetworkView.vue',
  '/settings/general/appearance': 'views/general/AppearanceView.vue',
  '/settings/management/web': 'views/management/WebGuiView.vue',
  '/settings/management/ssh': 'views/management/SshView.vue',
  '/settings/management/console': 'views/management/ConsoleView.vue',
  '/settings/hardware/performance': 'views/hardware/PerformanceView.vue',
  '/settings/hardware/storage': 'views/hardware/StorageView.vue',
  '/settings/hardware/tunables': 'tunables/views/TunablesView.vue',
  '/settings/logging/local': 'logging/views/LocalView.vue',
  '/settings/logging/remote': 'logging/views/RemoteView.vue',
  '/settings/logging/statistics': 'logging/views/StatisticsView.vue',
  '/settings/high-availability/status': 'views/high-availability/StatusView.vue',
  '/settings/high-availability/configuration': 'views/high-availability/ConfigurationView.vue',
  '/settings/users/users': 'users/views/UsersView.vue',
  '/settings/users/groups': 'users/views/GroupsView.vue',
  '/settings/users/privileges': 'users/views/PrivilegesView.vue',
  '/settings/authentication/servers': 'views/authentication/ServersView.vue',
  '/settings/authentication/policy': 'views/authentication/PolicyView.vue',
  '/settings/authentication/tester': 'views/authentication/TesterView.vue',
  '/settings/certificates/authorities': 'certificates/views/AuthoritiesView.vue',
  '/settings/certificates/certificates': 'certificates/views/CertificatesView.vue',
  '/settings/certificates/revocation': 'certificates/views/RevocationView.vue',
  '/settings/certificates/trust-store': 'certificates/views/TrustStoreView.vue',
  '/settings/updates/status': 'views/updates/StatusView.vue',
  '/settings/updates/plugins': 'views/updates/PluginsView.vue',
  '/settings/updates/packages': 'views/updates/PackagesView.vue',
  '/settings/updates/audit': 'views/updates/AuditView.vue',
  '/settings/updates/settings': 'views/updates/SettingsView.vue',
  '/settings/backup/backups': 'views/backup/BackupsView.vue',
  '/settings/backup/history': 'views/backup/HistoryView.vue',
  '/settings/backup/snapshots': 'views/backup/SnapshotsView.vue',
  '/settings/scheduled-tasks': 'scheduled-tasks/views/ScheduledTasksView.vue',
  '/settings/activity/processes': 'views/activity/ProcessesView.vue',
  '/settings/activity/statistics': 'views/activity/StatisticsView.vue',
  '/settings/crash-reports': 'views/crash-reports/CrashReportsView.vue',
}

/** The file of each context panel. */
const contextFiles = {
  '/settings/users/privileges': 'users/components/PrivilegesContext.vue',
}

/**
 * The file of each drawer. Create and edit share one, except where creating is
 * a form of its own.
 */
const drawerFiles = {
  '/settings/hardware/tunables/create': 'tunables/components/TunableDetail.vue',
  '/settings/hardware/tunables/edit/:id': 'tunables/components/TunableDetail.vue',
  '/settings/logging/remote/create': 'logging/components/DestinationDetail.vue',
  '/settings/logging/remote/edit/:id': 'logging/components/DestinationDetail.vue',
  '/settings/logging/statistics/edit/:id': 'logging/components/StatisticsDetail.vue',
  '/settings/high-availability/status/edit/:id': 'components/high-availability/ServiceDetail.vue',
  '/settings/users/users/create': 'users/components/UserDetail.vue',
  '/settings/users/users/edit/:id': 'users/components/UserDetail.vue',
  '/settings/users/groups/create': 'users/components/GroupDetail.vue',
  '/settings/users/groups/edit/:id': 'users/components/GroupDetail.vue',
  '/settings/users/privileges/edit/:id': 'users/components/PrivilegeDetail.vue',
  '/settings/authentication/servers/create': 'components/authentication/ServerCreate.vue',
  '/settings/certificates/authorities/create': 'certificates/components/AuthorityCreate.vue',
  '/settings/certificates/authorities/edit/:id': 'certificates/components/AuthorityDetail.vue',
  '/settings/certificates/certificates/create': 'certificates/components/CertificateCreate.vue',
  '/settings/certificates/certificates/edit/:id': 'certificates/components/CertificateDetail.vue',
  '/settings/certificates/revocation/edit/:id': 'certificates/components/RevocationDetail.vue',
  '/settings/updates/status/edit/:id': 'components/updates/ReleaseDetail.vue',
  '/settings/updates/plugins/edit/:id': 'components/updates/PluginDetail.vue',
  '/settings/updates/packages/edit/:id': 'components/updates/PackageDetail.vue',
  '/settings/updates/status/update': 'components/updates/UpdateDetail.vue',
  '/settings/backup/history/edit/:id': 'components/backup/BackupDetail.vue',
  '/settings/backup/snapshots/create': 'components/backup/SnapshotDetail.vue',
  '/settings/backup/snapshots/edit/:id': 'components/backup/SnapshotDetail.vue',
  '/settings/scheduled-tasks/create': 'scheduled-tasks/components/JobDetail.vue',
  '/settings/scheduled-tasks/edit/:id': 'scheduled-tasks/components/JobDetail.vue',
  '/settings/activity/processes/edit/:id': 'components/activity/ThreadDetail.vue',
  '/settings/activity/statistics/edit/:id': 'components/activity/MemoryTypeDetail.vue',
}

/** Every content URL: the tabs, and the pages without tabs. */
const contentPages = pages.flatMap(({ path, title, tabs }) =>
  (tabs.length ? tabs.map(([tab]) => tab) : [path]).map((path) => ({ path, title, tabs }))
)

// The app's own routes, with the shell replaced by its bare regions: no top
// bar, rail or panel frames to mount for every URL.
const Regions = defineComponent({
  render: () => [
    h('div', { id: 'section' }, h(RouterView, { name: 'section' })),
    h('div', { id: 'context' }, h(RouterView, { name: 'context' })),
    h('main', h(RouterView)),
    h(RouterView, { name: 'detail' }),
  ],
})

const Root = defineComponent({ render: () => h(RouterView) })

const testRoutes = routes.map(
  (r) => (r.component === AppShellLayout ? { ...r, component: Regions } : r) as RouteRecordRaw
)

// Mounted once: every test then navigates to its URL.
const router = createRouter({ history: createMemoryHistory(), routes: testRoutes })
let wrapper: VueWrapper

beforeAll(async () => {
  await router.push('/settings')
  wrapper = mount(Root, {
    attachTo: document.body,
    global: { plugins: [createPinia(), router, createBootstrap()] },
  })
})
afterAll(() => wrapper.unmount())

async function open(path: string) {
  await router.push(path)
  await flushPromises()
}

/**
 * The lazy component of each shell region, by route path. Taken before any
 * navigation, because the router replaces them with what they load.
 */
const regionsByPath = new Map(router.getRoutes().map((r) => [r.path, { ...r.components }]))
const regions = (path: string) => regionsByPath.get(path) ?? {}

const files = import.meta.glob<{ default: unknown }>([
  '../views/**/*.vue',
  '../components/**/*.vue',
  '../users/**/*.vue',
  '../certificates/**/*.vue',
  '../logging/**/*.vue',
  '../scheduled-tasks/**/*.vue',
  '../tunables/**/*.vue',
])

/** The component a lazy loader (of a route, or of a file) resolves to. */
async function load(loader: unknown): Promise<unknown> {
  expect(loader).toBeTypeOf('function')
  return (await (loader as () => Promise<{ default: unknown }>)()).default
}

const fileCases = (region: string, map: Record<string, string>) =>
  Object.entries(map).map(([path, file]) => ({ path, region, file }))

/** The list a drawer's path belongs to. */
/** Drawers that show no record, and the tab they open over. */
const otherDrawers: Record<string, string> = {
  '/settings/updates/status/update': '/settings/updates/status',
}

const listOf = (path: string) => otherDrawers[path] ?? path.replace(/\/(create|edit\/:id)$/, '')
const isTab = (path: string) => listOf(path) === path

const drawer = () => document.querySelector('.offcanvas.detail-drawer')

describe('settings routes', () => {
  it('covers exactly the URLs of the mock', () => {
    const actual = router
      .getRoutes()
      .map((r) => r.path)
      .filter((path) => path.startsWith('/settings'))
    const expected = [
      '/settings',
      ...pages.map((p) => p.path),
      ...pages.flatMap((p) => p.tabs.map(([path]) => path)),
      ...Object.keys(creates).map((list) => `${list}/create`),
      ...edits.map((list) => `${list}/edit/:id`),
      ...Object.keys(otherDrawers),
    ]
    expect(actual.sort()).toEqual(expected.sort())
  })

  it.each([
    ['/settings', '/settings/general/identity'],
    ...pages.filter((p) => p.tabs.length).map((p) => [p.path, p.tabs[0]![0]]),
  ])('%s opens %s', async (path, target) => {
    await open(path!)
    expect(router.currentRoute.value.path).toBe(target)
  })

  it.each(contentPages)('$path shows its title and tabs', async ({ path, title, tabs }) => {
    await open(path)
    const main = wrapper.get('main')

    expect(wrapper.find('#section nav').exists()).toBe(true)
    expect(main.get('h1').text()).toBe(title)
    const links = main.findAll('nav a')
    expect(links.map((a) => [a.attributes('href'), a.text()])).toEqual(tabs)
    const current = links.filter((a) => a.attributes('aria-current') === 'page')
    expect(current.map((a) => a.attributes('href'))).toEqual(tabs.length ? [path] : [])
    expect(main.find('nav').exists()).toBe(tabs.length > 0)
    expect(drawer()).toBeNull()
  })

  it('names the open tab in the document title', () => {
    const titles = contentPages.map(({ path, title, tabs }) => {
      const key = router.resolve(path).meta.titleKey
      const tab = tabs.find(([tabPath]) => tabPath === path)
      return { path, actual: key && i18next.t(key), expected: tab ? `${title}: ${tab[1]}` : title }
    })
    expect(titles.filter((t) => t.actual !== t.expected)).toEqual([])
  })

  it.each(Object.entries(creates))('%s/create opens the drawer "%s"', async (list, title) => {
    await open(`${list}/create`)
    expect(drawer()?.querySelector('.offcanvas-title')?.textContent).toBe(title)

    document.querySelector<HTMLButtonElement>('.detail-drawer .btn-close')!.click()
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe(list))
  })

  // Row ids are not always UUIDs: backup file names, package and memory type
  // names, keys built from several values. The reserved characters must survive.
  it.each(edits)('%s/edit/:id opens a drawer for that id', async (list) => {
    const id = 'config-1.2_a/b c:50%.xml'
    await open(`${list}/edit/${encodeURIComponent(id)}`)
    expect(drawer()).not.toBeNull()
    expect(router.currentRoute.value.params.id).toBe(id)

    document.querySelector<HTMLButtonElement>('.detail-drawer .btn-close')!.click()
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe(list))
  })

  it('has no edit drawer for authentication servers', () => {
    const target = router.resolve('/settings/authentication/servers/edit/1').matched[0]
    expect(target?.path).toBe('/:pathMatch(.*)*')
  })

  // Compares what the routes load, not the loaders: two loaders of one file
  // are different functions.
  it.each([
    ...fileCases('default', viewFiles),
    ...fileCases('context', contextFiles),
    ...fileCases('detail', drawerFiles),
  ])('$path loads $file as $region', async ({ path, region, file }) => {
    expect(await load(regions(path)[region])).toBe(await load(files[`../${file}`]))
  })

  it('names a file for every tab, filter panel and drawer, and no file twice', () => {
    const routed = (region: string) =>
      [...regionsByPath]
        .filter(([path, record]) => path.startsWith('/settings') && region in record)
        .map(([path]) => path)
        .sort()
    expect(Object.keys(viewFiles).sort()).toEqual(routed('default').filter(isTab))
    expect(Object.keys(contextFiles).sort()).toEqual(routed('context').filter(isTab))
    expect(Object.keys(drawerFiles).sort()).toEqual(routed('detail'))

    expect(new Set(Object.values(viewFiles)).size).toBe(Object.keys(viewFiles).length)
    const drawersByList = new Set(
      Object.entries(drawerFiles).map(([path, file]) => `${listOf(path)} ${file}`)
    )
    expect(new Set(Object.values(drawerFiles)).size).toBe(drawersByList.size)
  })

  it('keeps the list and panels mounted when a drawer opens', () => {
    const drawers = [
      ...Object.keys(creates).map((list) => ({ list, path: `${list}/create` })),
      ...edits.map((list) => ({ list, path: `${list}/edit/:id` })),
      ...Object.entries(otherDrawers).map(([path, list]) => ({ list, path })),
    ]
    for (const { list, path } of drawers) {
      const { detail, ...page } = regions(path)
      expect(detail, path).toBeDefined()
      expect(page, path).toEqual(regions(list))
    }
  })

  it('gives a context panel to the filtered lists only', () => {
    const withContext = contentPages
      .map(({ path }) => path)
      .filter((path) => 'context' in regions(path))
    expect(withContext.sort()).toEqual([...filtered].sort())
  })

  it.each(filtered)('%s fills the context panel', async (path) => {
    await open(path)
    expect(wrapper.get('#context').text()).not.toBe('')
  })
})
