import { afterEach, describe, expect, it, vi } from 'vitest'
import { getJson, postSearch } from '@/lib/api'
import CertificatesWidget from '../CertificatesWidget.vue'
import DnsmasqLeasesWidget from '../DnsmasqLeasesWidget.vue'
import KeaLeasesWidget from '../KeaLeasesWidget.vue'
import MonitWidget from '../MonitWidget.vue'
import OpenvpnClientsWidget from '../OpenvpnClientsWidget.vue'
import OpenvpnServersWidget from '../OpenvpnServersWidget.vue'
import { mountWidget } from './mountWidget'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))

const answerGet = (answers: Record<string, unknown>) =>
  vi.mocked(getJson).mockImplementation(async (path: string, params?: Record<string, string>) => {
    const key = params?.format ? path.replace('{format}', params.format) : path
    return answers[key] ?? {}
  })
const answerSearch = (answers: Record<string, unknown>) =>
  vi.mocked(postSearch).mockImplementation(async (path: string) => answers[path] ?? { rows: [] })

const rowsText = (wrapper: Awaited<ReturnType<typeof mountWidget>>) =>
  wrapper.findAll('tbody tr').map((tr) =>
    tr
      .findAll('th, td')
      .map((cell) => cell.text())
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()
  )

describe('VPN and service widgets', () => {
  afterEach(() => {
    vi.mocked(getJson).mockReset()
    vi.mocked(postSearch).mockReset()
  })

  describe('OpenVPN', () => {
    const sessions = {
      rows: [
        { id: '1', type: 'server', description: 'Road warriors', status: 'ok' },
        {
          id: '1_10.0.0.2:1194',
          type: 'server',
          common_name: 'alice',
          is_client: 1,
          bytes_sent: 10,
          bytes_received: 10,
        },
        {
          id: '1_10.0.0.3:1194',
          type: 'server',
          common_name: 'bob',
          is_client: 1,
          bytes_sent: 500,
          bytes_received: 500,
        },
        {
          id: '2',
          type: 'client',
          description: 'To HQ',
          real_address: '198.51.100.1',
          status: 'connected',
          virtual_address: '10.8.0.2',
        },
        { id: '3', type: 'client', description: 'Backup link', real_address: '198.51.100.2' },
      ],
    }

    it('clients: per server, the busiest client first, each with a kill button', async () => {
      answerSearch({})
      answerGet({ '/openvpn/service/search_sessions': sessions })
      const wrapper = await mountWidget(OpenvpnClientsWidget)

      expect(wrapper.find('h3').text()).toBe('Server Road warriors · Clients: 2')
      const rows = rowsText(wrapper)
      expect(rows[0]).toContain('bob')
      expect(rows[1]).toContain('alice')
      expect(wrapper.findAll('tbody button').map((b) => b.text())).toEqual(['Kill', 'Kill'])
      wrapper.unmount()
    })

    it('servers: the client instances, the tunnel only while one is up', async () => {
      answerGet({ '/openvpn/service/search_sessions': sessions })
      const wrapper = await mountWidget(OpenvpnServersWidget)

      const [up, down] = rowsText(wrapper)
      expect(up).toContain('To HQ')
      expect(up).toContain('10.8.0.2')
      expect(down).toContain('Backup link')
      expect(down).not.toContain('↓')
      wrapper.unmount()
    })
  })

  describe('DHCP leases', () => {
    const lease = (address: string, hostname: string, expire: number) => ({
      address,
      hostname,
      hwaddr: `00:00:00:00:00:${expire}`,
      expire,
    })

    it('Kea: says so when neither family is on', async () => {
      answerGet({
        '/kea/dhcpv4/get': { dhcpv4: { general: { enabled: '0' } } },
        '/kea/dhcpv6/get': { dhcpv6: { general: { enabled: '0' } } },
      })
      const wrapper = await mountWidget(KeaLeasesWidget)

      expect(wrapper.text()).toContain('Kea is currently disabled.')
      expect(postSearch).not.toHaveBeenCalled()
      wrapper.unmount()
    })

    it('Kea: the newest leases of both families, as many as configured, and the counts', async () => {
      answerGet({
        '/kea/dhcpv4/get': { dhcpv4: { general: { enabled: '1' } } },
        '/kea/dhcpv6/get': { dhcpv6: { general: { enabled: '0' } } },
      })
      answerSearch({
        '/kea/leases4/search': {
          rows: [lease('10.0.0.5', 'nas', 20), lease('10.0.0.6', '', 30)],
          stats: { active: 2, inactive: 1, total: 3 },
        },
        '/kea/leases6/search': { rows: [], stats: { active: 0, inactive: 0, total: 0 } },
      })
      const wrapper = await mountWidget(KeaLeasesWidget, { leasesToShow: '5' })

      expect(postSearch).toHaveBeenCalledWith(
        '/kea/leases4/search',
        expect.objectContaining({ rowCount: 5 })
      )
      expect(wrapper.text()).toContain('Active: 2 · Inactive: 1 · Total: 3')
      expect(rowsText(wrapper)).toEqual([
        'N/A 00:00:00:00:00:30 10.0.0.6',
        'nas 00:00:00:00:00:20 10.0.0.5',
      ])
      wrapper.unmount()
    })

    it('dnsmasq: how much of the lease limit is taken', async () => {
      answerGet({ '/dnsmasq/settings/get': { dnsmasq: { enable: '1', dhcp: { lease_max: '' } } } })
      answerSearch({ '/dnsmasq/leases/search': { rows: [lease('10.0.0.7', '*', 5)], total: 250 } })
      const wrapper = await mountWidget(DnsmasqLeasesWidget)

      expect(wrapper.text()).toContain('25% (250 / 1000 leases)')
      expect(rowsText(wrapper)).toEqual(['N/A 00:00:00:00:00:5 10.0.0.7'])
      wrapper.unmount()
    })
  })

  it('Certificates: soonest to expire first, without the hidden ones', async () => {
    const inDays = (days: number) => String(Math.floor(Date.now() / 1000) + days * 86_400)
    const row = (uuid: string, descr: string, valid_to: string) => ({
      uuid,
      descr,
      commonname: `${descr}.example`,
      caref: '',
      refid: '',
      refcount: '0',
      valid_to,
    })
    answerSearch({
      '/trust/ca/search': { rows: [row('ca', 'Root', inDays(3650))] },
      '/trust/cert/search': {
        rows: [
          row('web', 'Web', inDays(10)),
          row('old', 'Old', inDays(-5)),
          row('vpn', 'VPN', inDays(1)),
        ],
      },
    })
    const wrapper = await mountWidget(CertificatesWidget, { hiddenItems: ['vpn'] })

    const rows = wrapper.findAll('.v-list-item').map((item) => item.text())
    expect(rows).toHaveLength(3)
    expect(rows[0]).toMatch(/Old.*Expired on /)
    expect(rows[1]).toMatch(/Web.*Expires in 10 days, /)
    expect(rows[2]).toMatch(/Root/)
    wrapper.unmount()
  })

  it('Monit: says so while Monit does not answer', async () => {
    answerGet({
      '/monit/status/get/text': { result: 'failed', status: '' },
      '/monit/status/get/xml': { result: 'failed' },
    })
    const wrapper = await mountWidget(MonitWidget)

    expect(wrapper.text()).toContain('Monit is not running.')
    wrapper.unmount()
  })
})
