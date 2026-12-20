import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const api = vi.hoisted(() => ({ postJson: vi.fn() }))
vi.mock('@/lib/api', async (actual) => ({
  ...(await actual<typeof import('@/lib/api')>()),
  ...api,
}))

import { sessionId, useSessionsStore } from '../sessions'

describe('sessions store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.resetAllMocks()
    api.postJson.mockResolvedValue({
      total: 90,
      rowCount: 2,
      current: 3,
      rows: [
        {
          proto: 'udp',
          dir: 'out',
          src_addr: '10.11.70.103',
          src_port: '30558',
          dst_addr: '10.99.99.99',
          dst_port: '514',
          gw_addr: null,
          gw_port: null,
          state: 'SINGLE:NO_TRAFFIC',
          age: 298,
          expire: 30,
          pkts: 3803,
          bytes: 728292,
          avg: 2443,
          rule: '80',
          label: 'ea75bdef55a489950fd0ba32a09d7278',
          descr: 'let out anything from firewall host itself',
        },
        // A rule without a label: pftop's "*", no label nor description.
        {
          proto: 'tcp',
          dir: 'in',
          src_addr: 'fe80::1',
          src_port: '546',
          dst_addr: 'ff02::1:2',
          dst_port: '547',
          gw_addr: null,
          gw_port: null,
          state: 'ESTABLISHED:ESTABLISHED',
          age: 1,
          expire: 2,
          pkts: 0,
          bytes: 0,
          avg: 0,
          rule: '*',
        },
      ],
    })
  })

  it('asks the firewall for a page, searched and by rule', async () => {
    const store = useSessionsStore()
    store.search = '10.0.0.0/8'
    store.rule = 'abc'
    await store.sessions.load({
      page: 3,
      itemsPerPage: 25,
      sortBy: [{ key: 'bytes', order: 'desc' }],
    })
    expect(api.postJson).toHaveBeenCalledWith('/diagnostics/firewall/query_pf_top', {
      current: 3,
      rowCount: 25,
      sort: { bytes: 'desc' },
      searchPhrase: '10.0.0.0/8',
      ruleid: 'abc',
    })
    expect(store.sessions.total).toBe(90)
    expect(store.sessions.rows).toEqual([
      {
        key: '50',
        id: 'udp~out~10.11.70.103~30558~10.99.99.99~514',
        dir: 'out',
        proto: 'udp',
        source: { address: '10.11.70.103', port: '30558' },
        gateway: null,
        destination: { address: '10.99.99.99', port: '514' },
        state: 'SINGLE:NO_TRAFFIC',
        age: 298,
        expire: 30,
        pkts: 3803,
        bytes: 728292,
        avg: 2443,
        rule: {
          label: 'ea75bdef55a489950fd0ba32a09d7278',
          descr: 'let out anything from firewall host itself',
        },
      },
      expect.objectContaining({ key: '51', rule: { label: '', descr: '' } }),
    ])
  })

  it('names a session by its protocol, direction and ends', () => {
    const ends = {
      source: { address: 'fe80::1', port: '546' },
      destination: { address: 'ff02::1:2', port: '547' },
    }
    expect(sessionId({ proto: 'udp', dir: 'in', ...ends })).toBe('udp~in~fe80::1~546~ff02::1:2~547')
    expect(sessionId({ proto: 'icmp', dir: 'out', source: null, destination: null })).toBe(
      'icmp~out~~~~'
    )
  })
})
