import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import DashboardView from '../DashboardView.vue'

const responses: Record<string, unknown> = {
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

vi.mock('@/lib/api', () => ({ getJson: vi.fn(async (path: string) => responses[path]) }))

describe('DashboardView', () => {
  it('shows system information, assigned interfaces and gateways', async () => {
    const wrapper = mount(DashboardView, { global: { plugins: [createPinia()] } })

    await flushPromises()

    expect(wrapper.text()).toContain('fw.example.org')
    expect(wrapper.text()).toContain('192.0.2.2/24')
    expect(wrapper.text()).not.toContain('pflog0')
    expect(wrapper.text()).toContain('WAN_DHCP (active)')
    wrapper.unmount()
  })
})
