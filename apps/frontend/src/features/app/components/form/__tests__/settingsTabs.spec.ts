import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Component } from 'vue'
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson } from '@/lib/api'
import type { ModelField } from '@/lib/modelForm'
import { isOpen, toggle } from '@/tests/advancedPanels'
import { inShell } from '@/tests/reconfigureShell'
import { settingsFields as dnsmasqFields } from '@/features/services/dnsmasq/fields'
import DnsmasqView from '@/features/services/dnsmasq/views/SettingsView.vue'
import { settingsFields as kea4Fields } from '@/features/services/kea/dhcpv4/fields'
import Kea4View from '@/features/services/kea/dhcpv4/views/SettingsView.vue'
import { settingsFields as kea6Fields } from '@/features/services/kea/dhcpv6/fields'
import Kea6View from '@/features/services/kea/dhcpv6/views/SettingsView.vue'
import { settingsFields as monitFields } from '@/features/services/monit/fields'
import MonitView from '@/features/services/monit/views/SettingsView.vue'
import { settingsFields as unboundFields } from '@/features/services/unbound/fields'
import UnboundView from '@/features/services/unbound/views/SettingsView.vue'
import { settingsFields as ipsecFields } from '@/features/vpn/ipsec/fields'
import IpsecView from '@/features/vpn/ipsec/views/SettingsView.vue'
import SettingsFields from '../SettingsFields.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

/** A `get` answer with every field: numbers filled in, the others off or empty. */
function answer(fields: readonly ModelField[]) {
  const node: Record<string, unknown> = {}
  for (const { key, kind } of fields) {
    const path = key.split('.')
    const last = path.pop()!
    const parent = path.reduce(
      (at, part) => (at[part] ??= {}) as Record<string, unknown>,
      node as Record<string, unknown>
    )
    if (kind === 'check') parent[last] = '0'
    else if (kind === 'number') parent[last] = '10'
    else if (['select', 'multi', 'interfaces', 'choices'].includes(kind))
      parent[last] = { a: { value: 'A', selected: 1 } }
    else parent[last] = ''
  }
  return node
}

async function mountTab(view: Component, node: string, answered: Record<string, unknown>) {
  vi.mocked(getJson).mockResolvedValue({ [node]: answered })
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/')
  const wrapper = mount(inShell(view), {
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  document.body.innerHTML = ''
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset()
})

/** The keys that the template places within `wrapper`. */
const placedIn = (wrapper: Pick<VueWrapper, 'findAllComponents'>): string[] =>
  wrapper.findAllComponents(SettingsFields).flatMap((fields) => [...(fields.props('keys') ?? [])])

/** Per tab, the titles of its panels, with how many fields each has. */
const tabs: [string, Component, string, readonly ModelField[], [string, number][]][] = [
  [
    'Unbound',
    UnboundView,
    'unbound',
    unboundFields,
    [
      ['Advanced', 16],
      ['Serve Expired Settings', 5],
      ['Logging Settings', 8],
      ['Cache Settings', 10],
    ],
  ],
  [
    'Dnsmasq',
    DnsmasqView,
    'dnsmasq',
    dnsmasqFields,
    [
      ['Advanced', 5],
      ['Advanced', 3],
      ['Advanced', 5],
    ],
  ],
  [
    'Monit',
    MonitView,
    'monit',
    monitFields,
    [
      ['Advanced', 4],
      ['HTTPD settings', 8],
    ],
  ],
  [
    'Kea DHCPv4',
    Kea4View,
    'dhcpv4',
    kea4Fields,
    [
      ['Advanced', 4],
      ['Advanced', 4],
    ],
  ],
  [
    'Kea DHCPv6',
    Kea6View,
    'dhcpv6',
    kea6Fields,
    [
      ['Advanced', 3],
      ['Advanced', 4],
    ],
  ],
  [
    'IPsec',
    IpsecView,
    'ipsec',
    ipsecFields,
    [
      ['Advanced', 2],
      ['XAuth-PAM (deprecated)', 3],
      ['Advanced', 8],
      ['Retransmission', 5],
      ['Log levels', 18],
      ['Cisco Unity (deprecated)', 6],
    ],
  ],
]

describe.each(tabs)('the settings tab of %s', (_, view, node, fields, panels) => {
  // Monit's settings are answered without their node's name.
  const answered = () => (node === 'monit' ? answer(fields).general : answer(fields)) as never

  it('places every field once', async () => {
    const wrapper = await mountTab(view, node, answered())
    expect(placedIn(wrapper).sort()).toEqual(fields.map(({ key }) => key).sort())
  })

  it('has its advanced fields in panels', async () => {
    const wrapper = await mountTab(view, node, answered())
    const drawn = wrapper.findAll('.v-expansion-panel').map((panel) => {
      const title = toggle(panel.element).querySelector('span > span')!.textContent
      return [title, placedIn(panel).length]
    })
    expect(drawn).toEqual(panels)
  })
})

it('opens a card by its title only', async () => {
  const wrapper = await mountTab(UnboundView, 'unbound', answer(unboundFields))
  const [, expired] = wrapper.findAll('.v-expansion-panel')
  expect(isOpen(expired!.element)).toBe(false)
  await expired!.get('h2 > button').trigger('click')
  expect(isOpen(expired!.element)).toBe(true)
})

it('shows only the Service card of Kea with manual config', async () => {
  const settings = answer(kea4Fields) as { general: Record<string, string> }
  settings.general.manual_config = '1'
  const wrapper = await mountTab(Kea4View, 'dhcpv4', settings)
  expect(wrapper.findAll('fieldset')).toHaveLength(1)
  expect(wrapper.find('.v-expansion-panel').exists()).toBe(false)
})
