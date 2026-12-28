import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getActivePinia } from 'pinia'
import { postJson } from '@/lib/api'
import { httpError } from '@/tests/apiErrors'
import { rendered } from '@/tests/messages'
import { useReconfigureStore } from '@/features/app/stores/reconfigureStore'
import { sources } from '../registry'

vi.mock('@/lib/api', () => ({ postJson: vi.fn(), RECONFIGURE_TIMEOUT: 120_000 }))
const post = vi.mocked(postJson)

/** What each source posts to, and the firewall's answer when it worked: by default `{ status: 'ok' }`. */
const requests: Record<string, { path: string; answer?: unknown }> = {
  'apply:unbound': { path: '/unbound/service/reconfigure' },
  'apply:unbound-dnsbl': { path: '/unbound/service/dnsbl', answer: { status: 'OK' } },
  'apply:kea': { path: '/kea/service/reconfigure' },
  'apply:captive-portal': { path: '/captiveportal/service/reconfigure' },
  'apply:dnsmasq': { path: '/dnsmasq/service/reconfigure' },
  'apply:ids': { path: '/ids/service/reload_rules', answer: { status: 'OK\n\n' } },
  'apply:dhcrelay': { path: '/dhcrelay/service/reconfigure' },
  'apply:radvd': { path: '/radvd/service/reconfigure' },
  'apply:monit': { path: '/monit/service/reconfigure' },
  'apply:routes': { path: '/routes/routes/reconfigure' },
  'apply:gateways': { path: '/routing/settings/reconfigure' },
  'apply:interfaces': { path: '/interfaces/assignment/reconfigure' },
  'apply:vlan': { path: '/interfaces/vlan_settings/reconfigure' },
  'apply:lagg': { path: '/interfaces/lagg_settings/reconfigure' },
  'apply:bridge': { path: '/interfaces/bridge_settings/reconfigure' },
  'apply:loopback': { path: '/interfaces/loopback_settings/reconfigure' },
  'apply:tap': { path: '/interfaces/tap_settings/reconfigure' },
  'apply:vip': { path: '/interfaces/vip_settings/reconfigure' },
  'apply:gif': { path: '/interfaces/gif_settings/reconfigure' },
  'apply:gre': { path: '/interfaces/gre_settings/reconfigure' },
  'apply:vxlan': { path: '/interfaces/vxlan_settings/reconfigure' },
  'apply:neighbor': { path: '/interfaces/neighbor_settings/reconfigure' },
  'apply:wireless': { path: '/interfaces/wireless_settings/reconfigure' },
  'apply:tunables': { path: '/core/tunables/reconfigure' },
  'apply:syslog': { path: '/syslog/service/reconfigure' },
  'apply:jobs': { path: '/cron/service/reconfigure' },
  'apply:wireguard': { path: '/wireguard/service/reconfigure', answer: { result: 'ok' } },
  'apply:openvpn': { path: '/openvpn/service/reconfigure', answer: { result: 'ok' } },
  'apply:ipsec': { path: '/ipsec/service/reconfigure' },
  'apply:aliases': { path: '/firewall/alias/reconfigure' },
  'apply:groups': { path: '/firewall/group/reconfigure' },
  'apply:source_nat': { path: '/firewall/source_nat/apply', answer: { status: 'OK\n' } },
  'apply:d_nat': { path: '/firewall/d_nat/apply', answer: { status: 'OK\n' } },
  'apply:one_to_one': { path: '/firewall/one_to_one/apply', answer: { status: 'OK\n' } },
  'apply:npt': { path: '/firewall/npt/apply', answer: { status: 'OK\n' } },
  'apply:filter': { path: '/firewall/filter/apply', answer: { status: 'OK\n' } },
  'apply:shaper': { path: '/trafficshaper/service/reconfigure' },
}

/** What an earlier visit left to apply, as the browser keeps it. */
const leavePending = (id: string, changes: unknown[] = []) =>
  localStorage.setItem('10sense.reconfigure', JSON.stringify({ [id]: { pending: true, changes } }))
/** A change as saved, by the key of its text. */
const change = (key: string) => ({ severity: 'success', message: { key } })

const apply = (id: string) => useReconfigureStore().apply(sources[id]!.source)

beforeEach(() => {
  post.mockReset()
})

// After a reload, on a tab that uses none of the stores of what was changed.
describe('the sources that the pages declare, without a feature store', () => {
  it('are the ones listed here', () => {
    expect(Object.keys(sources).sort()).toEqual(Object.keys(requests).sort())
  })

  describe.each(Object.entries(requests))('%s', (id, { path, answer = { status: 'ok' } }) => {
    it('is applied', async () => {
      leavePending(id)
      post.mockResolvedValue(answer)

      expect(await apply(id)).toMatchObject({ ok: true })

      expect(post).toHaveBeenCalledExactlyOnceWith(path, {}, undefined, { timeout: 120_000 })
      const store = useReconfigureStore()
      expect(store.saved[id]).toBeUndefined()
      expect(rendered(store.live[id]?.result)).not.toBe('')
      expect(Object.keys(getActivePinia()!.state.value)).toEqual(['app/reconfigure'])
    })

    it('says why it failed, and stays pending', async () => {
      leavePending(id)
      post.mockRejectedValue(httpError(500))

      const result = await apply(id)

      expect(rendered(result.ok ? null : result.error)).toContain(
        'The firewall reported an error (HTTP 500).'
      )
      expect(useReconfigureStore().saved[id]?.pending).toBe(true)
    })
  })
})

describe('Kea, without its store', () => {
  it('collects the options of the DHCPv4 subnets first when DHCPv4 changed', async () => {
    leavePending('apply:kea', [
      change('services.kea.dhcpv6.subnets.notify.saved'),
      change('services.kea.dhcpv4.subnets.notify.saved'),
    ])
    post.mockResolvedValueOnce({ result: 'saved' }).mockResolvedValueOnce({ status: 'ok' })
    expect(await apply('apply:kea')).toMatchObject({ ok: true })
    expect(post.mock.calls.map(([path]) => path)).toEqual([
      '/kea/dhcpv4/set',
      '/kea/service/reconfigure',
    ])
  })

  it('leaves DHCPv4 alone when only DHCPv6 changed', async () => {
    leavePending('apply:kea', [change('services.kea.dhcpv6.subnets.notify.saved')])
    post.mockResolvedValue({ status: 'ok' })
    expect(await apply('apply:kea')).toMatchObject({ ok: true })
    expect(post.mock.calls.map(([path]) => path)).toEqual(['/kea/service/reconfigure'])
  })
})
