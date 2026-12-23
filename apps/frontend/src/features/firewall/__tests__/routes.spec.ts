/*
 * The URLs of the Firewall section built so far, and what each shows. Later
 * stages of #70 add their pages here.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter, RouterView, type RouteRecordRaw } from 'vue-router'
import { i18next } from '@shared/i18n'
import AppShellLayout from '@/features/app/views/AppShellLayout.vue'
import { routes } from '@/router'

// The lists load nothing; a record loads blank.
const answers: Record<string, unknown> = {
  '/firewall/alias/list_categories': { rows: [] },
  '/firewall/alias/get_table_size': { size: 100, used: 0 },
  '/firewall/alias/get_geo_ip': { alias: { geoip: { url: '', usages: 0, address_count: 0 } } },
  '/firewall/alias/list_countries': {},
  '/firewall/alias/list_user_groups': [],
  '/firewall/alias/list_network_aliases': [],
  '/firewall/alias_util/aliases': [],
  '/firewall/source_nat/get': {
    filter: { general: { snat_mode: { advanced: { value: 'Manual', selected: 1 } } } },
  },
  '/firewall/source_nat/list_categories': { rows: [] },
  '/firewall/source_nat/list_network_select_options': {},
  '/firewall/source_nat/list_port_select_options': {},
  '/firewall/d_nat/list_categories': { rows: [] },
  '/firewall/d_nat/list_network_select_options': {},
  '/firewall/d_nat/list_port_select_options': {},
  '/firewall/one_to_one/list_categories': { rows: [] },
  '/firewall/one_to_one/list_network_select_options': {},
  '/firewall/npt/list_categories': { rows: [] },
  '/firewall/npt/list_network_select_options': {},
  '/firewall/filter/list_categories': { rows: [] },
  '/firewall/filter/list_network_select_options': {},
  '/firewall/filter/list_port_select_options': {},
  '/firewall/filter/get_interface_list': {
    interfaces: { label: 'Interfaces', items: [{ value: 'lan', label: 'LAN', type: 'interface' }] },
  },
  '/trafficshaper/service/statistics': { status: 'ok', items: [] },
  '/diagnostics/firewall/stats': [],
  '/diagnostics/firewall/log': [],
  '/diagnostics/interface/get_interface_names': {},
  '/diagnostics/firewall/list_rule_ids': { items: [] },
  '/diagnostics/firewall/pf_statistics/{section}': {},
  '/firewall/migration/count_rules': { status: 'ok', count: 2 },
  '/firewall/migration/count_outbound': { status: 'ok', count: 0 },
}
vi.mock('@/lib/api', async (actual) => ({
  ...(await actual<typeof import('@/lib/api')>()),
  getJson: vi.fn(async (path: string) =>
    path in answers
      ? answers[path]
      : {
          category: { color: '', name: '', auto: '0' },
          group: { ifname: '', members: {}, sequence: '0', nogroup: '0', descr: '' },
          alias: { enabled: '1', name: '', type: {}, content: {}, description: '' },
          rule: { enabled: '1', sequence: '1', description: '' },
          pipe: { enabled: '1', bandwidth: '', description: '' },
          queue: { enabled: '1', weight: '100', description: '' },
        }
  ),
  postJson: vi.fn(async (path: string) =>
    path === '/diagnostics/firewall/query_states' || path === '/diagnostics/firewall/query_pf_top'
      ? { total: 0, rows: [] }
      : { result: 'ok' }
  ),
  postSearch: vi.fn(async () => ({ rows: [] })),
}))

/** Pages without tabs: their path, heading, document title and (empty) list. */
const singles: [path: string, heading: string, documentTitle: string, empty: string][] = [
  ['/firewall/categories', 'Categories', 'Categories · Firewall', 'No categories yet.'],
  ['/firewall/groups', 'Groups', 'Groups · Firewall', 'No interface groups yet.'],
  [
    '/firewall/diagnostics/aliases',
    'Alias tables',
    'Alias tables · Diagnostics · Firewall',
    'There are no alias tables.',
  ],
  [
    '/firewall/diagnostics/sessions',
    'Sessions',
    'Sessions · Diagnostics · Firewall',
    'There are no sessions.',
  ],
]

type Tab = [path: string, label: string, documentTitle: string]

/** Pages of tabs, by heading. */
const pages: Record<string, Tab[]> = {
  'Migration assistant': [
    [
      '/firewall/migration/rules',
      'Firewall rules',
      'Firewall rules · Migration assistant · Firewall',
    ],
    [
      '/firewall/migration/outbound',
      'Outbound NAT rules',
      'Outbound NAT rules · Migration assistant · Firewall',
    ],
  ],
  Aliases: [
    ['/firewall/aliases/list', 'Aliases', 'Aliases · Firewall'],
    ['/firewall/aliases/geoip', 'GeoIP settings', 'GeoIP settings · Firewall aliases'],
    ['/firewall/aliases/actions', 'Actions', 'Actions · Firewall aliases'],
  ],
  NAT: [
    ['/firewall/nat/source-nat', 'Source NAT', 'Source NAT · NAT'],
    ['/firewall/nat/destination-nat', 'Destination NAT', 'Destination NAT · NAT'],
    ['/firewall/nat/one-to-one', 'One-to-One', 'One-to-One · NAT'],
    ['/firewall/nat/npt', 'NPTv6', 'NPTv6 · NAT'],
  ],
  Shaper: [
    ['/firewall/shaper/pipes', 'Pipes', 'Pipes · Shaper'],
    ['/firewall/shaper/queues', 'Queues', 'Queues · Shaper'],
    ['/firewall/shaper/rules', 'Rules', 'Rules · Shaper'],
    ['/firewall/shaper/status', 'Status', 'Status · Shaper'],
  ],
  'Log files': [
    ['/firewall/log-files/general', 'General', 'General · Log files'],
    ['/firewall/log-files/live', 'Live view', 'Live view · Log files'],
    ['/firewall/log-files/overview', 'Overview', 'Overview · Log files'],
    ['/firewall/log-files/plain', 'Plain view', 'Plain view · Log files'],
  ],
  States: [
    ['/firewall/diagnostics/states/list', 'States', 'States · Diagnostics · Firewall'],
    ['/firewall/diagnostics/states/actions', 'Actions', 'State actions · Diagnostics · Firewall'],
  ],
  Statistics: [
    ['/firewall/diagnostics/statistics/info', 'Info', 'Info · Statistics · Firewall'],
    ['/firewall/diagnostics/statistics/memory', 'Memory', 'Memory · Statistics · Firewall'],
    ['/firewall/diagnostics/statistics/timeouts', 'Timeouts', 'Timeouts · Statistics · Firewall'],
    [
      '/firewall/diagnostics/statistics/interfaces',
      'Interfaces',
      'Interfaces · Statistics · Firewall',
    ],
    ['/firewall/diagnostics/statistics/rules', 'Rules', 'Rules · Statistics · Firewall'],
  ],
  Settings: [
    ['/firewall/settings/filter', 'Filter', 'Filter · Firewall settings'],
    ['/firewall/settings/nat', 'NAT', 'NAT · Firewall settings'],
    ['/firewall/settings/logging', 'Logging', 'Logging · Firewall settings'],
    ['/firewall/settings/aliases', 'Aliases', 'Aliases · Firewall settings'],
  ],
}
const tabs = Object.entries(pages).flatMap(([heading, list]) =>
  list.map((tab) => [...tab, heading] as const)
)

/** Lists with an edit drawer, and its title. */
const edits = {
  '/firewall/aliases/list': 'Alias',
  '/firewall/categories': 'Category',
  '/firewall/groups': 'Group',
  '/firewall/nat/source-nat': 'Source NAT rule',
  '/firewall/nat/destination-nat': 'Destination NAT rule',
  '/firewall/nat/one-to-one': 'One-to-one rule',
  '/firewall/nat/npt': 'NPTv6 rule',
  '/firewall/shaper/pipes': 'Pipe',
  '/firewall/shaper/queues': 'Queue',
  '/firewall/shaper/rules': 'Rule',
  '/firewall/log-files/live': 'Log entry',
  '/firewall/schedules': 'Schedule',
  '/firewall/diagnostics/sessions': 'Session',
}

/** Lists with a create drawer, and its title. */
const creates = {
  '/firewall/aliases/list': 'New alias',
  '/firewall/categories': 'New category',
  '/firewall/groups': 'New group',
  '/firewall/nat/source-nat': 'New source NAT rule',
  '/firewall/nat/destination-nat': 'New destination NAT rule',
  '/firewall/nat/one-to-one': 'New one-to-one rule',
  '/firewall/nat/npt': 'New NPTv6 rule',
  '/firewall/shaper/pipes': 'New pipe',
  '/firewall/shaper/queues': 'New queue',
  '/firewall/shaper/rules': 'New rule',
  '/firewall/schedules': 'New schedule',
}

// The app's own routes, with the shell replaced by its bare regions.
const Regions = defineComponent({
  render: () => [
    h('div', { id: 'section' }, h(RouterView, { name: 'section' })),
    h('main', h(RouterView)),
    h(RouterView, { name: 'detail' }),
  ],
})
const testRoutes = routes.map(
  (r) => (r.component === AppShellLayout ? { ...r, component: Regions } : r) as RouteRecordRaw
)
const router = createRouter({ history: createMemoryHistory(), routes: testRoutes })
let wrapper: VueWrapper

beforeAll(async () => {
  await router.push('/firewall')
  wrapper = mount(defineComponent({ render: () => h(RouterView) }), {
    attachTo: document.body,
    global: { plugins: [createPinia(), router] },
  })
})
afterAll(() => wrapper.unmount())

async function open(path: string) {
  await router.push(path)
  await flushPromises()
}

const drawer = () => document.querySelector('.detail-drawer')

describe('firewall routes', () => {
  it('covers exactly the pages built so far', () => {
    const actual = [...new Set(router.getRoutes().map((r) => r.path))].filter((path) =>
      path.startsWith('/firewall')
    )
    const expected = [
      '/firewall',
      '/firewall/aliases',
      '/firewall/nat',
      '/firewall/shaper',
      '/firewall/log-files',
      '/firewall/settings',
      '/firewall/diagnostics/states',
      '/firewall/diagnostics/statistics',
      '/firewall/migration',
      // The rules of a view, and their drawers (see "Rules").
      '/firewall/rules',
      '/firewall/rules/:view',
      '/firewall/rules/:view/create',
      '/firewall/rules/:view/edit/:id',
      // Samples, which are never empty; and the tabs that Settings had before.
      '/firewall/schedules',
      // Time ranges, over Schedules (see "Schedules").
      '/firewall/schedules/:schedule/ranges/create',
      '/firewall/schedules/:schedule/ranges/edit/:id',
      '/firewall/settings/schedules/:rest(.*)*',
      '/firewall/settings/:tab(normalization|advanced)/:rest(.*)*',
      // A session's rule, over Sessions (see "Sessions").
      '/firewall/diagnostics/sessions/edit/:id/rule/:rule',
      ...singles.map(([path]) => path),
      ...tabs.map(([path]) => path),
      ...Object.keys(creates).map((list) => `${list}/create`),
      ...Object.keys(edits).map((list) => `${list}/edit/:id`),
    ]
    expect(actual.sort()).toEqual(expected.sort())
  })

  it.each([
    ['/firewall', '/firewall/aliases/list'],
    ['/firewall/aliases', '/firewall/aliases/list'],
    ['/firewall/nat', '/firewall/nat/source-nat'],
    ['/firewall/settings', '/firewall/settings/filter'],
    ['/firewall/settings/schedules', '/firewall/schedules'],
    ['/firewall/settings/schedules/create', '/firewall/schedules'],
    ['/firewall/settings/normalization', '/firewall/settings/filter'],
    ['/firewall/settings/normalization/create', '/firewall/settings/filter'],
    ['/firewall/settings/advanced', '/firewall/settings/filter'],
    ['/firewall/rules', '/firewall/rules/all-rules'],
    ['/firewall/shaper', '/firewall/shaper/pipes'],
    ['/firewall/log-files', '/firewall/log-files/live'],
    ['/firewall/diagnostics/states', '/firewall/diagnostics/states/list'],
    ['/firewall/diagnostics/statistics', '/firewall/diagnostics/statistics/info'],
    // The first tab with legacy rules left.
    ['/firewall/migration', '/firewall/migration/rules'],
  ])('%s opens %s', async (path, target) => {
    await open(path)
    expect(router.currentRoute.value.path).toBe(target)
  })

  it.each(tabs)('%s shows the page and its tabs', async (path, _, __, heading) => {
    await open(path)
    const main = wrapper.get('main')
    expect(wrapper.find('#section [role="list"]').exists()).toBe(true)
    expect(main.get('h1').text()).toBe(heading)
    const links = main.findAll('nav a')
    expect(links.map((a) => [a.attributes('href'), a.text()])).toEqual(
      pages[heading]!.map(([tab, label]) => [tab, label])
    )
    const current = links.filter((a) => a.attributes('aria-current') === 'page')
    expect(current.map((a) => a.attributes('href'))).toEqual([path])
    expect(drawer()).toBeNull()
  })

  it.each(singles)('%s shows the page "%s", without tabs', async (path, heading, title, empty) => {
    await open(path)
    const main = wrapper.get('main')
    expect(main.get('h1').text()).toBe(heading)
    expect(main.find('nav a').exists()).toBe(false)
    expect(main.text()).toContain(empty)
    expect(drawer()).toBeNull()
    const key = router.resolve(path).meta.titleKey
    expect(key && i18next.t(key)).toBe(title)
  })

  it.each(tabs)('%s names the tab in the document title', (path, _, title) => {
    const key = router.resolve(path).meta.titleKey
    expect(key && i18next.t(key)).toBe(title)
  })

  it.each(Object.entries(creates))('%s/create opens the drawer "%s"', async (list, title) => {
    await open(`${list}/create`)
    expect(drawer()?.querySelector('h2')?.textContent).toBe(title)
    expect(router.resolve(`${list}/create`).meta.titleKey).toBe(router.resolve(list).meta.titleKey)
  })

  it.each(Object.entries(edits))('%s/edit/:id opens the drawer "%s"', async (list, title) => {
    await open(`${list}/edit/0b7b1c2e-1111-4222-8333-944455556666`)
    expect(drawer()?.querySelector('h2')?.textContent).toBe(title)
    expect(router.resolve(`${list}/edit/x`).meta.titleKey).toBe(router.resolve(list).meta.titleKey)
  })
})

describe('firewall routes: Rules', () => {
  it('shows the rules of the view in the URL, without tabs', async () => {
    await open('/firewall/rules/lan')
    const main = wrapper.get('main')
    expect(main.get('h1').text()).toBe('Rules')
    expect(main.find('nav a').exists()).toBe(false)
    expect(main.text()).toContain('No rules yet.')
    const key = router.resolve('/firewall/rules/lan').meta.titleKey
    expect(key && i18next.t(key)).toBe('Rules · Firewall')
  })

  it.each([
    ['/firewall/rules/lan/create', 'New rule'],
    ['/firewall/rules/lan/edit/0b7b1c2e-1111-4222-8333-944455556666', 'Rule'],
  ])('%s opens the drawer "%s"', async (path, title) => {
    await open(path)
    expect(drawer()?.querySelector('h2')?.textContent).toBe(title)
    expect(router.resolve(path).meta.titleKey).toBe(
      router.resolve('/firewall/rules/lan').meta.titleKey
    )
  })
})

describe('firewall routes: Schedules', () => {
  it('shows the schedules, without tabs', async () => {
    await open('/firewall/schedules')
    const main = wrapper.get('main')
    expect(main.get('h1').text()).toBe('Schedules')
    expect(main.find('nav a').exists()).toBe(false)
    expect(main.text()).toContain('office_hours')
    const key = router.resolve('/firewall/schedules').meta.titleKey
    expect(key && i18next.t(key)).toBe('Schedules · Firewall')
  })

  it.each([
    ['create', 'New time range'],
    ['edit/0b7b1c2e-1111-4222-8333-944455556666', 'Time range'],
  ])('a schedule\'s ranges/%s opens the drawer "%s" over them', async (path, title) => {
    await open(`/firewall/schedules/s1/ranges/${path}`)
    expect(drawer()?.querySelector('h2')?.textContent).toBe(title)
    expect(wrapper.get('main').text()).toContain('office_hours')
  })
})

describe('firewall routes: Sessions', () => {
  it("opens a session's rule in Rules' drawer over the list, closing back to the session", async () => {
    const session = '/firewall/diagnostics/sessions/edit/tcp~in~10.0.0.2~5000~10.0.0.1~443'
    const path = `${session}/rule/0b7b1c2e-1111-4222-8333-944455556666?rule=r1`
    await open(path)
    expect(wrapper.get('main h1').text()).toBe('Sessions')
    expect(drawer()?.querySelector('h2')?.textContent).toBe('Rule')
    expect(router.resolve(path).meta.titleKey).toBe(
      router.resolve('/firewall/diagnostics/sessions').meta.titleKey
    )
    const detail = router.currentRoute.value.matched.at(-1)!
    const props = detail.props.detail as (route: typeof router.currentRoute.value) => unknown
    expect(props(router.currentRoute.value)).toEqual({
      id: '0b7b1c2e-1111-4222-8333-944455556666',
      closeTo: `${session}?rule=r1`,
    })
  })
})
