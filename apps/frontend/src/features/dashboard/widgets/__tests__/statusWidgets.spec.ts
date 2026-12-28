import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { postJson, postSearch } from '@/lib/api'
import { recordToasts } from '@/tests/toasts'
import CarpWidget from '../CarpWidget.vue'
import ServicesWidget from '../ServicesWidget.vue'
import { mountWidget } from './mountWidget'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))

const answer = (path: string, body: unknown) =>
  vi.mocked(postSearch).mockImplementation(async (p) => (p === path ? body : { rows: [] }))

describe('status widgets', () => {
  afterEach(() => vi.mocked(postSearch).mockReset())

  it('Services: every service by description, with its controls', async () => {
    answer('/core/service/search', {
      rows: [
        { id: 'unbound', name: 'unbound', description: 'Unbound DNS', running: 1, locked: 0 },
        {
          id: 'configd',
          name: 'configd',
          description: 'System Configuration Daemon',
          running: 1,
          locked: 1,
        },
        { id: 'ntpd', name: 'ntpd', description: 'Network Time Daemon', running: 0, locked: 0 },
      ],
    })
    const wrapper = await mountWidget(ServicesWidget)

    const names = wrapper.findAll('tbody th').map((th) => th.text())
    expect(names).toEqual([
      expect.stringContaining('Network Time Daemon'),
      expect.stringContaining('System Configuration Daemon'),
      expect.stringContaining('Unbound DNS'),
    ])
    expect(wrapper.findAll('[role=group]')).toHaveLength(3)
    wrapper.unmount()
  })

  it('Services: a command that failed says why at its button, not in a toast', async () => {
    const { toasts } = recordToasts()
    answer('/core/service/search', {
      rows: [{ id: 'cron', name: 'cron', description: 'Cron', running: 1, locked: 0 }],
    })
    vi.mocked(postJson).mockRejectedValueOnce(new Error('down'))
    const wrapper = await mountWidget(ServicesWidget)
    const restart = wrapper.get('button[aria-label="Restart the service"]')
    await restart.trigger('click')
    await flushPromises()

    const message = document.getElementById(restart.attributes('aria-describedby') ?? '')
    expect(message?.textContent).toContain('Could not restart Cron.')
    expect(toasts).toEqual([])
    wrapper.unmount()
  })

  it('CARP: an interface and VHID with its CARP address, then its aliases', async () => {
    const row = (vhid: string, subnet: string, mode: string, status = 'MASTER') => ({
      interface: 'LAN',
      vhid,
      vhid_txt: `${vhid} (freq. 1/0)`,
      subnet,
      status,
      status_txt: status,
      mode,
    })
    answer('/diagnostics/interface/get_vip_status', {
      rows: [
        row('1', '10.0.0.10', 'ipalias'),
        row('1', '10.0.0.1', 'carp'),
        row('2', '10.0.1.1', 'carp', 'BACKUP'),
        row('3', '10.0.2.5', 'ipalias'),
      ],
    })
    const wrapper = await mountWidget(CarpWidget)

    const rows = wrapper.findAll('tbody tr').map((tr) => tr.text().replace(/\s+/g, ' '))
    expect(rows).toEqual([
      'LAN @ VHID 1 MASTER 10.0.0.1 (CARP) MASTER 10.0.0.10 (IP alias)',
      'LAN @ VHID 2 BACKUP 10.0.1.1 (CARP)',
    ])
    wrapper.unmount()
  })

  it('CARP: says so when there is none', async () => {
    answer('/diagnostics/interface/get_vip_status', { rows: [] })
    const wrapper = await mountWidget(CarpWidget)

    expect(wrapper.text()).toContain('No CARP addresses are configured.')
    wrapper.unmount()
  })
})
