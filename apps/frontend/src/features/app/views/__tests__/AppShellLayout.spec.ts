import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter, RouterView, type Router } from 'vue-router'
import { routes } from '@/router'
import { getJson, postJson, recheck } from '@/lib/api'
import { bus } from '@/lib/bus'
import { useConnectionStore } from '../../stores/connectionStore'
import { useShellStore } from '../../stores/shellStore'
import { chooseAt, optionLabels } from '@/tests/select'
import { resizeWindow } from '@/tests/windowSize'
import { typeInto, verified } from '@/tests/saveButton'

vi.mock('@/lib/api', () => ({
  getJson: vi.fn(),
  postJson: vi.fn(),
  recheck: vi.fn(),
  RECONFIGURE_TIMEOUT: 120_000,
}))

const GW = '6b0f4b5e-5a0e-4a8e-9a43-0f1f3d6c2a11'
const gatewayRow = (uuid: string, name: string, status: string, labelClass: string) => ({
  uuid,
  name,
  interface_descr: 'WAN',
  gateway: '10.11.70.1',
  defaultgw: false,
  ipprotocol: 'inet',
  status,
  label_class: labelClass,
  delay: '~',
  stddev: '~',
  loss: '~',
})
const apiResponses: Record<string, unknown> = {
  '/routing/settings/search_gateway': {
    rows: [
      gatewayRow(GW, 'WAN_GW', 'Online', 'fa fa-plug text-success'),
      gatewayRow('LAN_GW', 'LAN_GW', 'Online', 'fa fa-plug text-success'),
      gatewayRow('WAN_GW6', 'WAN_GW6', 'Offline', 'fa fa-plug text-danger'),
    ],
  },
  '/routing/settings/get_gateway/{uuid}': {
    gateway_item: {
      disabled: '0',
      name: 'WAN_GW',
      descr: '',
      interface: { wan: { value: 'WAN', selected: 1 } },
      ipprotocol: { inet: { value: 'IPv4', selected: 1 }, inet6: { value: 'IPv6', selected: 0 } },
      gateway: '10.11.70.1',
      defaultgw: '1',
      fargw: '0',
      monitor_disable: '1',
      monitor: '',
      priority: '255',
    },
  },
}

// A small stateful stand-in for the static routes API (RoutesController).
interface FakeRoute {
  network: string
  gateway: string
  descr: string
  enabled: string
}
let fakeRoutes: Map<string, FakeRoute>
const gatewayOptions = (selected: string) => ({
  WAN_GW: { value: 'WAN_GW - 10.11.70.1', selected: selected === 'WAN_GW' ? 1 : 0 },
  LAN_GW: { value: 'LAN_GW - 10.11.11.254', selected: selected === 'LAN_GW' ? 1 : 0 },
})
function resetFakeRoutes() {
  fakeRoutes = new Map([
    ['1', { network: '10.11.80.81/32', gateway: 'WAN_GW', descr: 'lab', enabled: '1' }],
    ['2', { network: '10.11.11.1/32', gateway: 'LAN_GW', descr: '', enabled: '1' }],
    ['3', { network: 'fd00::/64', gateway: 'WAN_GW', descr: 'v6 lab', enabled: '0' }],
  ])
}
function fakeGet(path: string, params: Record<string, string> = {}): unknown {
  switch (path) {
    case '/routes/routes/searchroute':
      return { rows: [...fakeRoutes].map(([uuid, r]) => ({ uuid, ...r })) }
    case '/routes/routes/ecmp_enabled':
      return { status: 'on' }
    case '/routes/routes/getroute':
      return { route: { network: '', gateway: gatewayOptions(''), descr: '', enabled: '1' } }
    case '/routes/routes/getroute/{uuid}': {
      const r = fakeRoutes.get(params.uuid!)!
      return { route: { ...r, gateway: gatewayOptions(r.gateway) } }
    }
    default:
      return apiResponses[path]
  }
}
let nextId = 10
function fakePost(path: string, body: unknown, params: Record<string, string> = {}): unknown {
  const route = (body as { route?: FakeRoute } | undefined)?.route
  // The firewall's live check (os-10sense model/validate) accepts every record here.
  if (path.startsWith('/tensense/model/validate/')) return { result: 'saved' }
  switch (path) {
    case '/routes/routes/addroute':
    case '/routes/routes/setroute/{uuid}':
      if (!route?.network) {
        return {
          result: 'failed',
          validations: {
            'route.network': 'Specify a valid network matching the gateways ip protocol.',
          },
        }
      }
      fakeRoutes.set(params.uuid ?? String(nextId++), route)
      return { result: 'saved' }
    case '/routes/routes/delroute/{uuid}':
      return { result: fakeRoutes.delete(params.uuid!) ? 'deleted' : 'not found' }
    case '/routes/routes/toggleroute/{uuid}/{enabled}':
      fakeRoutes.get(params.uuid!)!.enabled = params.enabled!
      return { result: params.enabled === '1' ? 'Enabled' : 'Disabled', changed: true }
    case '/routes/routes/reconfigure':
    case '/routing/settings/reconfigure':
      return { status: 'ok' }
    default:
      return undefined
  }
}

const Root = defineComponent({ render: () => h(RouterView) })

let wrapper: VueWrapper
let router: Router

async function open(path: string) {
  router = createRouter({ history: createMemoryHistory(), routes })
  await router.push(path)
  await router.isReady()
  wrapper = mount(Root, {
    attachTo: document.body,
    global: { plugins: [createPinia(), router], stubs: { PendingChangesButton: false } },
  })
  await flushPromises()
}

const drawer = () => document.querySelector<HTMLElement>('.route-drawer')
/** The open confirmation popover. */
function popover(): HTMLElement {
  const found = document.querySelector<HTMLElement>('.confirm-popover')
  if (!found) throw new Error('No popover')
  return found
}
const tableRows = () => wrapper.findAll('main tbody tr')

/** A button anywhere in the document (the drawer and popovers live outside the wrapper). */
function button(text: string, root: ParentNode = document): HTMLButtonElement {
  // A count badge after the label, as Apply's, aside.
  const found = [...root.querySelectorAll<HTMLButtonElement>('button')].find(
    (b) => b.textContent?.replace(/\d+$/, '').trim() === text
  )
  if (!found) throw new Error(`No button "${text}"`)
  return found
}

async function click(el: HTMLElement) {
  el.click()
  await flushPromises()
}

/** Clicks Proceed in the open confirmation popover. */
beforeEach(() => {
  // Wide: the section drawer is beside the page. AppShellResponsive.spec.ts has the others.
  resizeWindow(1280)
  localStorage.clear()
  resetFakeRoutes()
  vi.mocked(getJson).mockImplementation(async (path, params) => fakeGet(path, params))
  vi.mocked(postJson).mockReset()
  vi.mocked(postJson).mockImplementation(async (path, body, params) => fakePost(path, body, params))
  // The app must never fall back to the browser's own dialogs.
  vi.spyOn(window, 'confirm').mockImplementation(() => {
    throw new Error('window.confirm called')
  })
})

afterEach(() => {
  wrapper.unmount()
  vi.restoreAllMocks()
})

// Each test mounts the whole app, which can pass the default 5 s when the other
// spec files are competing for the CPU.
describe('app shell with the Routing mock', { timeout: 20_000 }, () => {
  it('renders rail, section nav, tabs and list, without a drawer', async () => {
    await open('/routing')

    expect(router.currentRoute.value.path).toBe('/routing/routes/static')
    expect(wrapper.get('a[aria-current="page"][href="/routing"]').text()).toContain('Routing')
    expect(wrapper.get('nav[aria-label="Routing navigation"]').text()).toContain('Gateways')
    expect(wrapper.get('main nav[aria-label="Route views"]').text()).toContain('Routing table')
    expect(tableRows()).toHaveLength(3)
    expect(drawer()).toBeNull()
  })

  it('leads with the skip link in the top bar, to the main content', async () => {
    await open('/routing')
    const header = wrapper.get('header')
    const first = wrapper.get('a[href], button')
    expect(first.attributes('href')).toBe('#main-content')
    expect(first.text()).toBe('Skip to main content')
    expect(header.element.contains(first.element)).toBe(true)
    const main = wrapper.get('#main-content')
    expect(main.element.tagName).toBe('MAIN')
    expect(main.attributes('tabindex')).toBe('-1')
  })

  it('is tinted as chosen: the top bar, the navigation and the page', async () => {
    await open('/routing')
    const nav = (name: string) => wrapper.get(`nav[aria-label="${name} navigation"]`)
    // The layout parts are stubs: their colour is an attribute.
    const shell = useShellStore()
    const untinted = () => {
      expect(wrapper.get('header').attributes('color')).toBe('surface-light')
      expect(nav('Main').attributes('color')).toBeUndefined()
      expect(wrapper.get('main').classes().join()).not.toContain('bg-')
      expect(nav('Routing').attributes('color')).toBeUndefined()
    }
    untinted()

    shell.tint = 'violet'
    await flushPromises()
    expect(wrapper.get('header').attributes('color')).toBe('tint-bar-violet')
    expect(nav('Main').attributes('color')).toBe('tint-panel-violet')
    expect(wrapper.get('main').classes()).toContain('bg-tint-page-violet')
    expect(nav('Routing').attributes('color')).toBe('tint-panel-violet')

    shell.tint = null
    await flushPromises()
    untinted()
  })

  it('shows the logo in the rail, not in the top bar', async () => {
    await open('/routing')
    expect(
      wrapper.find('nav[aria-label="Main navigation"] svg[aria-label="OPNsense"]').exists()
    ).toBe(true)
    expect(wrapper.find('header svg[aria-label="OPNsense"]').exists()).toBe(false)
  })

  it('shows items without a page as disabled', async () => {
    await open('/routing/routes/static')
    const disabled = wrapper.get('[aria-disabled="true"]')
    expect(disabled.text()).toContain('Policy routing')
    // Not a link.
    expect(disabled.element.tagName).not.toBe('A')
  })

  it('filters the list from the filter bar above it', async () => {
    await open('/routing/routes/static')
    const family = () => wrapper.get('#route-family').element
    expect(optionLabels(family())).toEqual(['IPv4 + IPv6 (3)', 'IPv4 (2)', 'IPv6 (1)'])
    await chooseAt(family(), 2)
    expect(tableRows()).toHaveLength(1)
    await chooseAt(family(), 0)
    expect(tableRows()).toHaveLength(3)
  })

  it('opens a record in the drawer and saves it back to the list', async () => {
    await open('/routing/routes/static')
    await wrapper.get('a[href="/routing/routes/static/edit/2"]').trigger('click')
    // The drawer view is lazy-loaded, so the navigation outlasts one flush.
    await vi.waitFor(() =>
      expect(router.currentRoute.value.path).toBe('/routing/routes/static/edit/2')
    )
    await flushPromises()

    expect(document.querySelector<HTMLInputElement>('#route-network')!.value).toBe('10.11.11.1/32')

    await typeInto(document.querySelector('#route-descr'), 'edited')
    await verified()
    document.querySelector<HTMLFormElement>('#route-form')!.requestSubmit()
    await flushPromises()

    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/routing/routes/static'))
    expect(postJson).toHaveBeenCalledWith(
      '/routes/routes/setroute/{uuid}',
      {
        route: expect.objectContaining({
          enabled: '1',
          network: '10.11.11.1/32',
          gateway: 'LAN_GW',
          descr: 'edited',
        }),
      },
      { uuid: '2' }
    )
    expect(tableRows()[1]!.text()).toContain('edited')
    expect(button('Apply changes')).toBeTruthy()

    await click(button('Apply changes'))
    expect(postJson).toHaveBeenLastCalledWith('/routes/routes/reconfigure', {}, undefined, {
      timeout: 120_000,
    })
    expect(document.body.textContent).not.toContain('Apply changes')
  })

  it('keeps the drawer open and shows errors for an invalid new record', async () => {
    await open('/routing/routes/static/create')
    expect(drawer()?.textContent).toContain('New route')

    await typeInto(document.querySelector('#route-descr'), 'no network')
    await verified()
    document.querySelector<HTMLFormElement>('#route-form')!.requestSubmit()
    await flushPromises()

    expect(router.currentRoute.value.path).toBe('/routing/routes/static/create')
    const network = document.querySelector('#route-network')!
    expect(network.getAttribute('aria-invalid')).toBe('true')
    expect(drawer()?.textContent).toContain(
      'Specify a valid network matching the gateways ip protocol.'
    )
  })

  it('opens a bug report over the page, which stays as it is', async () => {
    await open('/routing/routes/static')
    await chooseAt(wrapper.get('#route-family').element, 2)
    const table = wrapper.get('main table').element
    wrapper.get<HTMLElement>('button[aria-label="Report a bug"]').element.click()
    await flushPromises()
    expect(drawer()?.textContent).toContain('Create issue on GitHub')
    expect(router.currentRoute.value.path).toBe('/routing/routes/static')

    await click(drawer()!.querySelector<HTMLButtonElement>('button[aria-label="Close"]')!)
    expect(drawer()).toBeNull()
    expect(wrapper.get('main table').element).toBe(table)
    expect(tableRows()).toHaveLength(1)
  })

  it('closes the drawer with its close button and returns to the list', async () => {
    await open('/routing/routes/static/edit/1')
    document.querySelector<HTMLButtonElement>('.route-drawer button[aria-label="Close"]')!.click()
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/routing/routes/static'))
  })

  it('discards edits on Cancel without asking', async () => {
    await open('/routing/routes/static/edit/1')
    const description = document.querySelector<HTMLInputElement>('#route-descr')!
    description.value = 'changed'
    description.dispatchEvent(new Event('input'))
    await click(button('Cancel', drawer()!))

    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/routing/routes/static'))
    expect(tableRows()[0]!.text()).not.toContain('changed')
  })

  it('removes a route from the drawer after confirming in a popover', async () => {
    await open('/routing/routes/static/edit/1')
    await click(button('Remove route', drawer()!))
    expect(document.body.textContent).toContain('Remove "lab"?')
    // The popover's proceed button repeats the action's label.
    await vi.waitFor(() => popover())
    await click(button('Remove route', popover()))

    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/routing/routes/static'))
    expect(tableRows()).toHaveLength(2)
  })

  it('cancels a removal from the popover', async () => {
    await open('/routing/routes/static/edit/1')
    await click(button('Remove route', drawer()!))
    await vi.waitFor(() => popover())
    await click(button('Cancel', popover()))

    expect(router.currentRoute.value.path).toBe('/routing/routes/static/edit/1')
    expect(tableRows()).toHaveLength(3)
  })

  it('manages rows: select, disable, remove, clear', async () => {
    await open('/routing/routes/static')
    expect(wrapper.findAll('tbody input[type="checkbox"]')).toHaveLength(3)
    expect(() => button('Remove')).toThrow() // no actions until something is selected

    await tableRows()[1]!.get('input[type="checkbox"]').trigger('click')
    const selectAll = () => wrapper.get<HTMLInputElement>('thead input[type="checkbox"]')
    expect(selectAll().element.indeterminate).toBe(true)

    await click(button('Disable'))
    expect(postJson).toHaveBeenCalledWith(
      '/routes/routes/toggleroute/{uuid}/{enabled}',
      {},
      { uuid: '2', enabled: '0' }
    )
    expect(tableRows()[1]!.classes()).toContain('text-medium-emphasis')
    expect((button('Enable') as HTMLButtonElement).disabled).toBe(false)

    await click(button('Remove'))
    expect(document.body.textContent).toContain('Remove "10.11.11.1/32"?')
    await vi.waitFor(() => popover())
    await click(button('Remove', popover()))
    expect(tableRows()).toHaveLength(2)

    await selectAll().trigger('click')
    expect(wrapper.findAll('tbody input:checked')).toHaveLength(2)
    await click(button('Remove'))
    expect(document.body.textContent).toContain('Remove 2 routes?')

    await click(wrapper.get<HTMLElement>('button[aria-label="Clear selection"]').element)
    expect(wrapper.findAll('tbody input:checked')).toHaveLength(0)
    // The bar slides out first.
    await vi.waitFor(() => expect(() => button('Remove')).toThrow())
    expect(tableRows()).toHaveLength(2)
  })

  it('shows a lost connection, but not while a reboot is expected', async () => {
    await open('/routing')
    const connection = useConnectionStore()
    const lost = () => document.querySelector('.connection-dialog')

    const release = connection.expectDowntime()
    bus.emit('api:unreachable', { cause: 'offline' })
    await flushPromises()
    expect(lost()).toBeNull()

    release()
    await flushPromises()
    expect(recheck).toHaveBeenCalled()
    await vi.waitFor(() => expect(lost()).not.toBeNull())

    bus.emit('api:restored')
  })

  it("checks the firewall's health", async () => {
    await open('/routing')
    expect(getJson).toHaveBeenCalledWith('/diagnostics/system/system_time', undefined, undefined, {
      signal: expect.any(AbortSignal),
    })
  })

  it('renders no side panel at all for power', async () => {
    await open('/power')
    expect(
      wrapper
        .find('aside, nav[aria-label$=" navigation"]:not([aria-label="Main navigation"])')
        .exists()
    ).toBe(false)
    expect(wrapper.find('main').text()).toContain('Shut down')
  })

  it('edits a gateway through the API and shows server validations', async () => {
    await open(`/routing/gateways/edit/${GW}`)
    await vi.waitFor(() => expect(document.querySelector('#gateway-priority')).not.toBeNull())
    expect(getJson).toHaveBeenCalledWith('/routing/settings/get_gateway/{uuid}', { uuid: GW })
    // Monitoring is off, so the monitor IP field is hidden (as upstream).
    expect(document.querySelector('#gateway-monitor')).toBeNull()
    // The model's `disabled` is "0", shown as an "Enabled" switch that is on.
    const enabled = document.querySelector<HTMLInputElement>('#gateway-disabled')!
    expect(enabled.checked).toBe(true)

    const saves: unknown[] = [
      {
        result: 'failed',
        validations: { 'gateway_item.priority': 'Priority must be a value between 1 and 255.' },
      },
      { result: 'saved' },
    ]
    const setGateway = '/routing/settings/set_gateway/{uuid}'
    vi.mocked(postJson).mockImplementation(async (path, body, params) =>
      path === setGateway ? saves.shift() : fakePost(path, body, params)
    )
    const priority = document.querySelector<HTMLInputElement>('#gateway-priority')!
    await typeInto(priority, '999')
    await verified()
    document.querySelector<HTMLFormElement>('#gateway-form')!.requestSubmit()
    await flushPromises()

    expect(router.currentRoute.value.path).toBe(`/routing/gateways/edit/${GW}`)
    expect(priority.getAttribute('aria-invalid')).toBe('true')
    expect(drawer()?.textContent).toContain('Priority must be a value between 1 and 255.')

    await typeInto(priority, '10')
    enabled.click()
    await verified()
    document.querySelector<HTMLFormElement>('#gateway-form')!.requestSubmit()
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/routing/gateways'))
    const sets = vi.mocked(postJson).mock.calls.filter(([path]) => path === setGateway)
    expect(sets).toHaveLength(2)
    expect(sets[1]![1]).toMatchObject({
      gateway_item: { priority: '10', defaultgw: '1', monitor_disable: '1', disabled: '1' },
    })
    expect(button('Apply changes')).toBeTruthy()

    await click(button('Apply changes'))
    expect(postJson).toHaveBeenLastCalledWith('/routing/settings/reconfigure', {}, undefined, {
      timeout: 120_000,
    })
    expect(document.body.textContent).not.toContain('Apply changes')
  })

  it('collapses the section navigation into a rail with the menu button in the top bar', async () => {
    await open('/routing/routes/static')
    const nav = () => wrapper.get('nav[aria-label="Routing navigation"]')
    // Vuetify's drawer is stubbed (tests/layoutStubs.ts): its props are attributes.
    const rail = () => nav().attributes('data-rail') === 'true'
    const toggle = wrapper.get('button[aria-label="Collapse Routing navigation"]')
    expect(toggle.attributes('aria-expanded')).toBe('true')
    expect(toggle.attributes('aria-controls')).toBe(nav().attributes('id'))
    expect(rail()).toBe(false)

    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(toggle.attributes('aria-label')).toBe('Expand Routing navigation')
    // Still there, as a rail: the group headings only for screen readers.
    expect(nav().attributes('data-open')).toBe('true')
    expect(rail()).toBe(true)
    expect(nav().get('h2').classes()).toContain('d-sr-only')

    // Flies out while it has the focus.
    await nav().trigger('focusin')
    expect(nav().attributes('expanded')).toBe('true')
    expect(nav().get('h2').classes()).not.toContain('d-sr-only')
    await nav().trigger('focusout', { relatedTarget: null })
    expect(nav().attributes('expanded')).toBe('false')

    await toggle.trigger('click')
    expect(rail()).toBe(false)
  })
})

// A page of tabs is the parent route of its tabs: its frame (heading, Apply,
// service controls, tabs) stays mounted while the tab below it changes.
describe('pages of tabs as nested routes', { timeout: 20_000 }, () => {
  const heading = () => wrapper.find('main h1').element

  it.each([
    [
      '/services/unbound',
      '/services/unbound/overrides',
      '/services/unbound/logs',
      '/services/unbound/overrides/create',
    ],
    [
      '/vpn/wireguard',
      '/vpn/wireguard/instances',
      '/vpn/wireguard/logs',
      '/vpn/wireguard/instances/create',
    ],
    [
      '/services/kea-dhcpv4',
      '/services/kea-dhcpv4/leases',
      '/services/kea-dhcpv4/logs',
      '/services/kea-dhcpv4/subnets/create',
    ],
    [
      '/routing/routes',
      '/routing/routes/static',
      '/routing/routes/table',
      '/routing/routes/static/create',
    ],
    [
      '/routing/gateways',
      '/routing/gateways',
      '/routing/gateways/logs',
      '/routing/gateways/create',
    ],
  ])('keeps the frame of %s mounted from tab to tab', async (page, first, other, drawer) => {
    await open(page)
    expect(router.currentRoute.value.path).toBe(first)
    const frame = heading()

    await router.push(other)
    await flushPromises()
    expect(router.currentRoute.value.path).toBe(other)
    expect(heading()).toBe(frame)

    await router.push(drawer)
    await flushPromises()
    expect(heading()).toBe(frame)
  })

  it('gives the next page a frame of its own', async () => {
    await open('/services/kea-dhcpv4')
    const frame = heading()
    const title = frame.textContent

    await router.push('/services/kea-dhcpv6')
    await flushPromises()
    expect(heading()).not.toBe(frame)
    expect(heading().textContent).not.toBe(title)
  })

  it("shows a tab's buttons next to the tabs, on its drawers and the tabs that share them", async () => {
    const enable = () => document.querySelector('#wireguard-enabled')
    await open('/vpn/wireguard/instances')
    const button = enable()
    expect(button?.closest('div:has(> nav)')).not.toBeNull()

    await router.push('/vpn/wireguard/instances/create')
    await flushPromises()
    expect(enable()).toBe(button)

    await router.push('/vpn/wireguard/peers')
    await flushPromises()
    expect(enable()).toBe(button)

    await router.push('/vpn/wireguard/logs')
    await flushPromises()
    expect(enable()).toBeNull()
  })

  it('reads the enable switch again on each tab, not on its drawers', async () => {
    const reads = () =>
      vi.mocked(getJson).mock.calls.filter(([path]) => path === '/wireguard/general/get').length
    await open('/vpn/wireguard/instances')
    const first = reads()
    expect(first).toBeGreaterThan(0)

    await router.push('/vpn/wireguard/instances/create')
    await flushPromises()
    expect(reads()).toBe(first)

    await router.push('/vpn/wireguard/peers')
    await flushPromises()
    expect(reads()).toBe(first + 1)
  })
})
