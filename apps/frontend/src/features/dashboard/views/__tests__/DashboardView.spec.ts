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
        { id: 'gateways', x: 6, y: 0, w: 4 },
        { id: 'plugin', type: 'plugin', x: 10, y: 0, w: 2 },
      ],
    },
  },
  '/diagnostics/system/system_information': { name: 'fw.example.org', versions: ['OPNsense 26.7'] },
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
    // A title links to its page only when the firewall sends a link.
    const links = [...document.body.querySelectorAll('h2 a')].map((a) => a.textContent)
    expect(links).toEqual(['Interfaces'])
    wrapper.unmount()
  })

  it('shows a widget it cannot draw only while editing, with its upstream code', async () => {
    const wrapper = await mounted()
    expect(document.body.textContent).not.toContain('Plugin Widget')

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
})
