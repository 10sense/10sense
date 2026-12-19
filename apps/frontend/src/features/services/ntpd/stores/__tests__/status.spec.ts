import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { getJson } from '@/lib/api'
import { gpsInfo } from '../../models'
import { peerStatus } from '../../statusDot'
import { useNtpdStatusStore } from '../status'

vi.mock('@/lib/api', () => ({ getJson: vi.fn() }))
const get = vi.mocked(getJson)

beforeEach(() => {
  setActivePinia(createPinia())
  get.mockReset()
})

const peer = (over: object = {}) => ({
  status: '*',
  server: '162.159.200.1',
  refid: '10.55.8.4',
  stratum: '3',
  type: 'u',
  when: '41',
  poll: '64',
  reach: '377',
  delay: '8.914',
  offset: '0.412',
  jitter: '0.201',
  ...over,
})
const meta = {
  key: { server: 'The remote NTP server' },
  symbols: {
    status: { '*': { descr: 'The current system peer', status: 'Active Peer' } },
    connection_type: { u: 'Unicast' },
  },
}

describe('peers', () => {
  it('read the peers and what their symbols mean', async () => {
    get.mockImplementation(async (path) =>
      path === '/ntpd/service/meta' ? meta : { rows: [peer()], rowCount: 1 }
    )
    const store = useNtpdStatusStore()
    expect(store.empty).toBeNull()
    await store.report.load()
    expect(store.empty).toBe(false)
    expect(store.statusName(store.rows[0]!)).toBe('Active Peer')
    expect(store.report.data?.meta.connectionType).toEqual({ u: 'Unicast' })
    expect(peerStatus(store.rows[0]!, 'Active Peer').severity).toBe('success')
  })

  it('ask what the symbols mean once, not at every poll', async () => {
    get.mockImplementation(async (path) =>
      path === '/ntpd/service/meta' ? meta : { rows: [peer()] }
    )
    const store = useNtpdStatusStore()
    await store.report.load()
    await store.report.load()
    expect(get.mock.calls.filter(([path]) => path === '/ntpd/service/meta')).toHaveLength(1)
    expect(get.mock.calls.filter(([path]) => path === '/ntpd/service/status')).toHaveLength(2)
    expect(store.statusName(store.rows[0]!)).toBe('Active Peer')
  })

  it('are empty while ntpd reports none, and read PHP’s empty list as no descriptions', async () => {
    get.mockImplementation(async (path) =>
      path === '/ntpd/service/meta' ? { key: [], symbols: [] } : { rows: [] }
    )
    const store = useNtpdStatusStore()
    await store.report.load()
    expect(store.empty).toBe(true)
    expect(store.report.data?.meta).toEqual({ key: {}, status: {}, connectionType: {} })
  })

  it('give a failed load its sentence', async () => {
    get.mockRejectedValue(new Error('down'))
    const store = useNtpdStatusStore()
    await store.report.load()
    expect(store.report.error).not.toBeNull()
  })

  it('colour a peer by its symbol', () => {
    const severity = (status: string) => peerStatus(peer({ status }), '').severity
    expect(['+', 'o', '#'].map(severity)).toEqual(['success', 'success', 'success'])
    expect(severity('-')).toBe('warning')
    expect(severity('x')).toBe('danger')
    expect([' ', '.', '__pool'].map(severity)).toEqual(['secondary', 'secondary', 'secondary'])
  })
})

describe('GPS', () => {
  const fix = {
    ok: true,
    lat: 52.37403,
    lat_deg: 52,
    lat_min: 22.4418,
    lat_dir: 'N',
    lon: 4.88969,
    lon_deg: 4,
    lon_min: 53.3814,
    lon_dir: 'E',
    alt: '2.0',
    alt_unit: 'M',
    sat: '8',
    gps_satview: '11',
  }

  it('show the position, altitude and satellites of a valid fix', async () => {
    get.mockResolvedValue({ gps: fix })
    const store = useNtpdStatusStore()
    await store.gps.load()
    expect(store.gps.data?.info).toEqual({
      latitude: { decimal: '52.37403', position: '52° 22.44180N' },
      longitude: { decimal: '4.88969', position: '4° 53.38140E' },
      map: 'https://maps.google.com/?q=52.37403,4.88969',
      location: '52.37403, 4.88969',
      altitude: '2.0 M',
      satellites: { inView: '11', inUse: '8' },
    })
  })

  it('show nothing without a fix, with no GPS, or with a GGA quality of 0', async () => {
    expect(gpsInfo({ ok: false })).toBeNull()
    expect(gpsInfo({ ok: '0', lat: 1, lon: 2 })).toBeNull()
    get.mockResolvedValue({ gps: [] })
    const store = useNtpdStatusStore()
    await store.gps.load()
    expect(store.gps.data).toEqual({ info: null })
  })

  it('show a fix without values as an empty card', () => {
    expect(gpsInfo({ ok: '1' })).toEqual({})
  })
})
