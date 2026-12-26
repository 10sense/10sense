import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { healthCharts } from '../healthGraph'
import { categoryOf } from '../healthReports'
import { useHealthSettingsStore } from '../healthSettings'
import { fetchTop } from '../insight'
import { useInsightDetailsStore } from '../insightDetails'
import { useNetflowSettingsStore } from '../netflowSettings'
import { useInterfacesStore } from '@/store/interfacesStore'
import { useTrafficStore } from '../traffic'
import { clientCounts, useUnboundOverviewStore } from '../unboundOverview'
import { policyAction, useUnboundQueriesStore, type BlocklistPolicy } from '../unboundQueries'

vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  getJson: vi.fn(),
  postJson: vi.fn(),
}))
const get = vi.mocked(getJson)
const post = vi.mocked(postJson)

beforeEach(() => {
  setActivePinia(createPinia())
  get.mockReset()
  post.mockReset()
})

const counters = (time: number, received: string, transmitted: string) => ({
  time,
  interfaces: {
    lan: { name: 'LAN', 'bytes received': received, 'bytes transmitted': transmitted },
  },
})

describe('traffic', () => {
  it('turns counters into bits per second', async () => {
    const store = useTrafficStore()
    get.mockResolvedValueOnce(counters(100, '1000', '0'))
    await store.pollRates()
    expect(store.rates).toEqual([])
    get.mockResolvedValueOnce(counters(102, '3000', '500'))
    await store.pollRates()
    expect(store.rates).toMatchObject([{ interfaceId: 'lan', in: 8000, out: 2000 }])
  })

  it('names and orders interfaces as the whole app does', async () => {
    const row = (identifier: string, description: string, virtual = '0') => ({
      device: identifier,
      identifier,
      description,
      config: { virtual },
    })
    const rows = [row('lo0', 'Loopback', '1'), row('opt10', 'Z'), row('opt1', 'A'), row('', 'none')]
    get.mockResolvedValueOnce({ rows: [...rows, row('lan', 'A')] })
    const known = useInterfacesStore()
    await known.list.load()
    expect(known.names).toEqual(['A (opt1)', 'A (lan)', 'Z', 'Loopback'])

    const store = useTrafficStore()
    const counter = { name: 'z', 'bytes received': '0', 'bytes transmitted': '0' }
    get.mockResolvedValueOnce({ time: 1, interfaces: { opt10: counter, lan: counter } })
    await store.pollRates()
    expect(store.interfaces).toEqual([
      { id: 'lan', name: 'A (lan)' },
      { id: 'opt10', name: 'Z' },
    ])
  })

  it('skips an interface whose counters started over', async () => {
    const store = useTrafficStore()
    get.mockResolvedValueOnce(counters(100, '1000', '0'))
    await store.pollRates()
    get.mockResolvedValueOnce(counters(102, '10', '0'))
    await store.pollRates()
    expect(store.rates).toEqual([])
  })

  it('adds up what a host transfers, and keeps it listed when it goes quiet', async () => {
    const store = useTrafficStore()
    const host = {
      address: '10.0.0.1',
      rname: 'nas.lab.',
      rate_bits_in: 800,
      rate_bits_out: 80,
      cumulative_bytes_in: 100,
      cumulative_bytes_out: 10,
      details: [],
    }
    get.mockResolvedValue({ lan: { status: 'ok', records: [host] } })
    await store.pollHosts(['lan', 'wan'])
    await store.pollHosts(['lan', 'wan'])
    expect(get.mock.lastCall?.[1]).toEqual({ interfaces: 'lan,wan' })
    expect(store.talkers).toMatchObject([{ hostname: 'nas.lab', totalIn: 200, in: 800 }])
    get.mockResolvedValue({ lan: { status: 'ok', records: [] } })
    await store.pollHosts(['lan'])
    expect(store.talkers).toMatchObject([{ totalIn: 200, in: 0, maxIn: 800 }])
  })
})

describe('whether a list is empty', () => {
  it('is no longer so of the top talkers once a host was seen, until the next visit', async () => {
    vi.useFakeTimers()
    try {
      const store = useTrafficStore()
      store.startVisit()
      const host = {
        address: '10.0.0.1',
        rname: '',
        rate_bits_in: 1,
        rate_bits_out: 1,
        cumulative_bytes_in: 1,
        cumulative_bytes_out: 1,
        details: [],
      }
      const poll = (records: unknown[]) => {
        get.mockResolvedValueOnce({ lan: { status: 'ok', records } })
        return store.pollHosts(['lan'])
      }
      expect(store.hostsEmpty).toBeNull()
      await poll([])
      expect(store.hostsEmpty).toBe(true)
      await poll([host])
      expect(store.hostsEmpty).toBe(false)
      store.startVisit()
      expect(store.hostsEmpty).toBe(false)

      vi.advanceTimersByTime(121_000)
      await poll([])
      expect(store.talkers).toEqual([])
      expect(store.hostsEmpty).toBe(false)
      store.startVisit()
      expect(store.hostsEmpty).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })

  it('is not said of the flows once they were filtered, until the next visit', async () => {
    const store = useInsightDetailsStore()
    store.startVisit()
    get.mockResolvedValue([])
    expect(store.empty).toBeNull()
    await store.list.load()
    expect(store.empty).toBe(true)

    store.filters.port = '443'
    expect(store.empty).toBe(false)
    await store.list.load()
    // Cleared: the answer is still to the filter.
    store.filters.port = ''
    expect(store.empty).toBe(false)
    await store.list.load()
    expect(store.empty).toBe(false)
    store.startVisit()
    expect(store.empty).toBe(true)
  })

  it('is not known of filtered flows that did not load', async () => {
    const store = useInsightDetailsStore()
    store.filters.port = '443'
    get.mockRejectedValueOnce(new Error('network'))
    await store.list.load()
    expect(store.empty).toBeNull()
  })
})

describe('health', () => {
  const set = {
    data: [
      {
        key: 'user',
        values: [
          [0, 5],
          [60, null],
        ],
      },
      { key: 'processes', values: [[60, 90]] },
      { key: 'unused', values: [] },
    ],
  }

  it('makes a chart of each axis, scaled', () => {
    const charts = healthCharts({
      set,
      axis_labels: { y: 'Utilization', y1: 'Processes' },
      field_axes: { processes: 'y1' },
      field_scales: { user: '10' },
      field_units: { user: '%' },
    })
    expect(charts).toEqual([
      {
        label: 'Utilization',
        times: [0, 60],
        series: [{ name: 'user', unit: '%', values: [50, null] }],
      },
      { label: 'Processes', times: [60], series: [{ name: 'processes', unit: '', values: [90] }] },
    ])
  })

  it('separates the scales that an older firewall mixes', () => {
    const charts = healthCharts({ set, 'y-axis_label': '[U]tilization, [#]Number' })
    expect(charts.map(({ label }) => label)).toEqual(['user', 'processes'])
  })

  it('has no chart for a report that does not exist', () => {
    expect(healthCharts({ set: [], title: 'error' })).toEqual([])
  })

  it.each([
    ['system-mbuf', 'system'],
    ['ntpd', 'services'],
    ['test-gw-quality', 'quality'],
  ])('%s is in %s', (id, category) => {
    expect(categoryOf(id)).toBe(category)
  })

  it('takes "OK" for an applied change', async () => {
    const store = useHealthSettingsStore()
    get.mockResolvedValue({ systemhealth: { enabled: '1' } })
    await store.settings.load()
    post.mockImplementation((path) =>
      Promise.resolve(path.endsWith('/set') ? { result: 'saved' } : { status: 'OK' })
    )
    await store.settings.save()
    expect(store.settings.pending).toBe(false)
    expect(store.settings.saveError).toBeNull()
  })
})

describe('NetFlow settings', () => {
  const list = { lan: { value: 'LAN', selected: 1 }, wan: { value: 'WAN', selected: 0 } }
  it('maps nested validations to the fields', async () => {
    const store = useNetflowSettingsStore()
    get.mockResolvedValue({
      netflow: {
        capture: {
          interfaces: list,
          egress_only: [],
          version: { v9: { value: 'v9', selected: 1 } },
          targets: { '': { value: '', selected: 1 } },
        },
        collect: { enable: '0' },
        activeTimeout: '1800',
        inactiveTimeout: '15',
      },
    })
    await store.settings.load()
    expect(store.settings.form).toMatchObject({ interfaces: ['lan'], targets: [], version: 'v9' })
    post.mockResolvedValue({
      result: 'failed',
      validations: { 'netflow.capture.targets': 'Bad target', 'netflow.activeTimeout': 'Bad time' },
    })
    await store.settings.save()
    expect(store.settings.validations).toEqual({
      targets: 'Bad target',
      activeTimeout: 'Bad time',
    })
  })
})

describe('Insight rankings', () => {
  it('joins fields and the filters in use', async () => {
    get.mockResolvedValue([{ total: 5, label: 'https', src_addr: null, last_seen: 1 }])
    const query = { provider: 'P', from: 1, to: 2, max: 25, measure: 'octets' as const }
    const records = await fetchTop({
      ...query,
      fields: ['a', 'b'],
      filters: { if: 'vtnet0', src_addr: '', dst_addr: ' 10.0.0.1, ' },
    })
    expect(records).toMatchObject([{ total: 5, src_addr: '', if: '' }])
    expect(get.mock.lastCall?.[1]).toMatchObject({ field: 'a,b' })
    expect(get.mock.lastCall?.[2]).toEqual({
      filter_field: 'if,dst_addr',
      filter_value: 'vtnet0,10.0.0.1',
    })
  })
})

describe('Unbound statistics', () => {
  it('orders times and sums up the clients beyond ten', () => {
    const slot = Object.fromEntries(
      Array.from({ length: 12 }, (_, i) => [`c${i}`, { count: 20 - i, hostname: '' }])
    )
    const counts = clientCounts({ '120.0': slot, '60.0': [] })
    expect(counts.times).toEqual([60_000, 120_000])
    expect(counts.clients).toHaveLength(11)
    expect(counts.clients[10]).toMatchObject({ address: '', values: [0, 10 + 9] })
  })

  it('reads empty rankings and percentages', async () => {
    const store = useUnboundOverviewStore()
    get.mockResolvedValue({
      total: 10,
      blocklist_size: 0,
      resolved: { total: 4, pcnt: '40.00' },
      blocked: { total: 0, pcnt: 0 },
      start_time: 5,
      top: { 'a.example.': { total: 3, pcnt: '30.00' } },
      top_blocked: [],
    })
    await store.totals.load('10')
    expect(store.totals.error).toBeNull()
    expect(store.totals.data).toMatchObject({
      since: 5000,
      passedDomains: [{ domain: 'a.example', total: 3, percentage: 30 }],
      blockedDomains: [],
    })
  })

  it('reads the charts again while they are live, without the overview loading', async () => {
    const store = useUnboundOverviewStore()
    store.enabled.data = true
    let answer!: (value: unknown) => void
    const answered = new Promise((resolve) => (answer = resolve))
    get.mockReturnValue(answered as ReturnType<typeof getJson>)
    store.queries.data = { times: [], total: [], blocked: [] }
    store.clients.data = { times: [], clients: [] }
    const refreshed = store.refreshCharts()
    expect(store.queries.loading).toBe(false)
    expect(store.isOverviewLoading).toBe(false)
    // A refresh while one runs is dropped.
    await store.refreshCharts()
    expect(get).toHaveBeenCalledTimes(2)
    answer({})
    await refreshed
  })

  it('offers what a policy does not do yet', async () => {
    const store = useUnboundQueriesStore()
    const row = { time: 1, client: 'c', type: 'A', domain: 'a.example.', status: 0 }
    get.mockResolvedValue({
      rows: [
        { ...row, action: 'Pass' },
        { ...row, action: 'Block', uuid: 'p' },
      ],
    })
    await store.list.load()
    const [pass, block] = store.list.rows
    expect(pass!.id).not.toBe(block!.id)
    const policy: BlocklistPolicy = { id: 'p', name: 'P', sourceNets: [], allowed: [], blocked: [] }
    expect(policyAction(pass!, policy)).toBe('block')
    expect(policyAction(pass!, { ...policy, blocked: ['a.example'] })).toBe('allow')
    expect(policyAction(block!, policy)).toBe('allow')
    expect(policyAction(block!, { ...policy, allowed: ['a.example'] })).toBe('block')
  })
})
