import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import DashboardView from '../DashboardView.vue'

const module = (id: string, link = '') => ({
  id,
  module: id === 'plugin' ? 'Plugin.js' : `${id}.js`,
  link,
  multiple: false,
  translations: { title: id === 'plugin' ? 'Plugin Widget' : id },
})

const responses: Record<string, unknown> = {
  '/core/dashboard/get_dashboard': {
    modules: [
      module('systeminformation'),
      module('interfaces', '/ui/interfaces/overview'),
      module('gateways'),
      module('plugin'),
    ],
    dashboard: {
      options: [],
      widgets: [
        { id: 'systeminformation', x: 0, y: 0, w: 2 },
        { id: 'interfaces', x: 2, y: 0, w: 4 },
        { id: 'gateways', x: 6, y: 0, w: 4, widget: { gateways: ['WAN_DHCP'] } },
        { id: 'plugin', type: 'plugin', x: 10, y: 0, w: 2 },
      ],
    },
  },
  '/diagnostics/system/system_information': {
    name: 'fw.example.org',
    versions: ['OPNsense 26.7'],
    updates: 'Click to check for updates.',
  },
  '/diagnostics/system/system_time': {
    uptime: '02:03:04',
    loadavg: '0.1, 0.2, 0.3',
    datetime: 'now',
    config: 'then',
  },
  '/interfaces/overview/interfaces_info': {
    rows: [
      {
        device: 'vtnet0',
        identifier: 'wan',
        description: 'WAN',
        enabled: true,
        status: 'up',
        addr4: '192.0.2.2/24',
        config: {},
      },
      { device: 'pflog0', identifier: '', description: 'Unassigned Interface' },
    ],
  },
  '/routing/settings/search_gateway': {
    rows: [
      {
        uuid: 'WAN_DHCP',
        name: 'WAN_DHCP',
        interface_descr: 'WAN',
        gateway: '192.0.2.1',
        defaultgw: true,
        status: 'Online',
        label_class: 'fa fa-plug text-success',
        delay: '~',
        stddev: '~',
        loss: '~',
      },
      {
        uuid: 'BACKUP_GW',
        name: 'BACKUP_GW',
        interface_descr: 'OPT1',
        defaultgw: false,
        status: 'Offline',
        label_class: 'fa fa-plug text-danger',
        delay: '~',
        stddev: '~',
        loss: '~',
      },
    ],
  },
}

vi.mock('@/lib/api', () => ({
  getJson: vi.fn(async (path: string) => responses[path]),
  postJson: vi.fn(),
}))

async function mounted() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:any(.*)*', component: { render: () => null } }],
  })
  const wrapper = mount(DashboardView, {
    attachTo: document.body,
    global: { plugins: [createPinia(), router] },
  })
  // The widgets are lazy components, rendered in GridStack's items.
  await vi.dynamicImportSettled()
  await flushPromises()
  await vi.dynamicImportSettled()
  await flushPromises()
  return wrapper
}

describe('DashboardView', () => {
  it('shows the saved widgets with their data', async () => {
    const wrapper = await mounted()
    const page = document.body.textContent ?? ''

    expect(page).toContain('fw.example.org')
    expect(page).toContain('192.0.2.2/24')
    expect(page).not.toContain('pflog0')
    expect(page).toContain('WAN_DHCP (active)')
    expect(page).toContain('Click to check for updates.')
    // Only the gateways chosen in the widget's options.
    expect(page).not.toContain('BACKUP_GW')
    // A title links to its page only when the firewall sends a link.
    const links = [...document.body.querySelectorAll('h2 a')].map((a) => a.textContent)
    expect(links).toEqual(['Interfaces'])
    wrapper.unmount()
  })

  it('shows a widget it cannot draw with its upstream code, removable while editing', async () => {
    const wrapper = await mounted()
    expect(document.body.textContent).toContain('Plugin Widget')
    expect(document.body.textContent).toContain('/usr/local/opnsense/www/js/widgets/Plugin.js')
    expect(document.body.querySelector('[aria-label="Remove Plugin Widget"]')).toBeNull()

    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Edit dashboard')!
      .trigger('click')
    await flushPromises()

    expect(document.body.textContent).toContain('Plugin Widget')
    expect(document.body.textContent).toContain('/usr/local/opnsense/www/js/widgets/Plugin.js')
    expect(document.body.querySelector('[aria-label="Remove Plugin Widget"]')).not.toBeNull()
    wrapper.unmount()
  })

  it("sets a widget's options into the draft", async () => {
    const wrapper = await mounted()
    const button = (name: string) =>
      [...document.body.querySelectorAll<HTMLButtonElement>('button')].find(
        (b) => b.textContent?.trim() === name || b.getAttribute('aria-label') === name
      )!
    button('Edit dashboard').click()
    await flushPromises()

    button('Options of Gateways').click()
    await flushPromises()
    const backup = [
      ...document.body.querySelectorAll<HTMLInputElement>('input[type=checkbox]'),
    ].find((input) => input.closest('label, .v-checkbox')?.textContent?.includes('BACKUP_GW'))!
    expect(backup.checked).toBe(false)
    backup.click()
    await flushPromises()
    button('Apply').click()
    await flushPromises()

    expect(document.body.textContent).toContain('BACKUP_GW')
    expect(button('Save').disabled).toBe(false)
    wrapper.unmount()
  })
})
