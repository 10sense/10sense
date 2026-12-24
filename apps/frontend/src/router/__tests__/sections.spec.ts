/*
 * What the sections Interfaces, VPN, Services and Help show around their pages:
 * the menu, where the section itself leads, and the pages without a spec of
 * their own (Network tests, License).
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter, RouterView, type RouteRecordRaw } from 'vue-router'
import { i18next } from '@shared/i18n'
import AppShellLayout from '@/features/app/views/AppShellLayout.vue'
import { routes } from '@/router'

// Requests stay unanswered: this spec is about the routes, whatever a view shows.
await vi.hoisted(async () => {
  const { default: axios } = await import('axios')
  axios.defaults.adapter = () => new Promise(() => {})
})

type Item = [label: string, href: string]
interface Menu {
  /** Where the section itself leads. */
  first: string
  groups: { heading?: string; items: Item[] }[]
}

const menus: Record<string, Menu> = {
  '/interfaces': {
    first: '/interfaces/interfaces',
    groups: [
      {
        heading: 'Network',
        items: [
          ['Interfaces', '/interfaces/interfaces'],
          ['Virtual IPs', '/interfaces/virtual-ips'],
          ['Hostwatch', '/interfaces/hostwatch'],
          ['Neighbors', '/interfaces/neighbors'],
        ],
      },
      {
        heading: 'Devices',
        items: [
          ['Virtual devices', '/interfaces/virtual-devices'],
          ['Tunnels', '/interfaces/tunnels'],
          ['Point-to-point', '/interfaces/point-to-point'],
          ['Wireless', '/interfaces/wireless'],
        ],
      },
      {
        heading: 'Diagnostics',
        items: [
          ['Network tests', '/interfaces/tests'],
          ['Packet capture', '/interfaces/packet-capture'],
          ['Netstat', '/interfaces/netstat'],
        ],
      },
      { heading: undefined, items: [['Settings', '/interfaces/settings']] },
    ],
  },
  '/vpn': {
    first: '/vpn/status/wireguard',
    groups: [
      { heading: undefined, items: [['Status', '/vpn/status']] },
      {
        heading: 'Protocols',
        items: [
          ['WireGuard', '/vpn/wireguard'],
          ['OpenVPN', '/vpn/openvpn'],
          ['IPsec', '/vpn/ipsec'],
        ],
      },
      { heading: 'Diagnostics', items: [['IPsec databases', '/vpn/ipsec-databases']] },
    ],
  },
  '/services': {
    first: '/services/status',
    groups: [
      { heading: undefined, items: [['Status', '/services/status']] },
      {
        heading: undefined,
        items: [
          ['Captive Portal', '/services/captive-portal'],
          ['DHCP Relay', '/services/dhcp-relay'],
          ['Dnsmasq DNS & DHCP', '/services/dnsmasq'],
          ['Intrusion Detection', '/services/intrusion-detection'],
          ['Kea DHCPv4', '/services/kea-dhcpv4'],
          ['Kea DHCPv6', '/services/kea-dhcpv6'],
          ['Kea DDNS Agent', '/services/kea-ddns'],
          ['Monit', '/services/monit'],
          ['Network Time', '/services/network-time'],
          ['Router Advertisements', '/services/router-advertisements'],
          ['Unbound DNS', '/services/unbound'],
        ],
      },
    ],
  },
  '/help': {
    first: '/help/license',
    groups: [
      {
        heading: undefined,
        items: [
          ['Documentation', 'https://docs.opnsense.org/'],
          ['User Forum', 'https://forum.opnsense.org/'],
          ['Commercial Support', 'https://opnsense.org/support-overview/commercial-support/'],
        ],
      },
      { heading: undefined, items: [['License', '/help/license']] },
    ],
  },
}

const networkTests: Item[] = [
  ['Ping', '/interfaces/tests/ping'],
  ['Trace route', '/interfaces/tests/trace-route'],
  ['Port probe', '/interfaces/tests/port-probe'],
  ['DNS lookup', '/interfaces/tests/dns-lookup'],
]

// The app's own routes, with the shell replaced by its bare regions.
const Regions = defineComponent({
  render: () => [
    h('div', { id: 'section' }, h(RouterView, { name: 'section' })),
    h('main', h(RouterView)),
  ],
})
const router = createRouter({
  history: createMemoryHistory(),
  routes: routes.map(
    (r) => (r.component === AppShellLayout ? { ...r, component: Regions } : r) as RouteRecordRaw
  ),
})
let wrapper: VueWrapper

beforeAll(async () => {
  await router.push('/help')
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

/** An item's label, without the hint for screen readers that a link opens a new tab. */
const label = (title: Element) =>
  [...title.childNodes]
    .filter((node) => !(node instanceof HTMLElement && node.matches('.d-sr-only')))
    .map((node) => node.textContent)
    .join('')
    .trim()

const titleOf = (path: string) => {
  const key = router.resolve(path).meta.titleKey
  return key && i18next.t(key)
}

describe.each(Object.entries(menus))('%s', (section, { first, groups }) => {
  it('leads to its first page', async () => {
    await open(section)
    expect(router.currentRoute.value.path).toBe(first)
  })

  it('has its menu', async () => {
    await open(section)
    const shown = wrapper.findAll('#section .nav-group').map((group) => ({
      heading: group.find('h2').exists() ? group.get('h2').text() : undefined,
      items: group
        .findAll('.v-list-item-title')
        .map(({ element }) => [
          label(element),
          element.closest('.v-list-item')!.getAttribute('href'),
        ]),
    }))
    expect(shown).toEqual(groups)
  })

  it('has a page for every item, and marks it as the current one', async () => {
    for (const [item, href] of groups.flatMap((group) => group.items)) {
      if (!href.startsWith('/')) continue
      await open(href)
      expect(router.currentRoute.value.path.startsWith(href)).toBe(true)
      const current = wrapper.findAll('#section [aria-current="page"]')
      expect(current.map((link) => link.text())).toEqual([item])
    }
  })
})

describe('Network tests', () => {
  it('opens the first test', async () => {
    await open('/interfaces/tests')
    expect(router.currentRoute.value.path).toBe('/interfaces/tests/ping')
  })

  it.each(networkTests)('%s is a tab under the one heading', async (test, path) => {
    await open(path)
    const main = wrapper.get('main')
    expect(main.findAll('h1').map((title) => title.text())).toEqual(['Network tests'])
    const tabs = main.findAll('nav a')
    expect(tabs.map((tab) => [tab.text(), tab.attributes('href')])).toEqual(networkTests)
    const current = tabs.filter((tab) => tab.attributes('aria-current') === 'page')
    expect(current.map((tab) => tab.text())).toEqual([test])
    expect(titleOf(path)).toBe(`${test} · Network tests`)
  })
})

describe('License', () => {
  it("shows upstream's license, with links to the projects and the packages", async () => {
    await open('/help/license')
    const main = wrapper.get('main')
    expect(main.get('h1').text()).toBe('License')
    expect(titleOf('/help/license')).toBe('License')
    expect(main.text()).toContain('Copyright © 2014-2026 Deciso B.V.')
    expect(main.text()).toContain('THIS SOFTWARE IS PROVIDED "AS IS"')
    expect(main.text()).not.toContain('[[')
    expect(main.findAll('a').map((link) => link.attributes('href'))).toEqual([
      'https://opnsense.org/',
      'https://www.freebsd.org/',
      'https://www.pfsense.org/',
      'https://m0n0.ch/wall/',
      '/settings/updates/packages',
    ])
  })
})
