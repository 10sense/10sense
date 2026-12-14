import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { rendersAs } from '@/tests/messages'
import statsFixture from '@/tests/fixtures/settings/syslog-service-stats.json'
import { postSearch } from '@/lib/api'
import {
  StatisticsPageSchema,
  type StatisticRow,
} from '@shared/zod/settings/logging/statistics.dto'
import { groupStatistics, useSyslogStatisticsStore } from '../logging/statistics'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))

const row = (
  name: string,
  id: string,
  instance: string,
  type: string,
  number = '0',
  description = ''
): StatisticRow => ({
  '#': `${name}|${id}|${instance}|${type}`,
  SourceName: name,
  SourceId: id,
  SourceInstance: instance,
  State: 'a',
  Type: type,
  Number: number,
  Description: description,
})

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(postSearch).mockReset().mockResolvedValue(statsFixture)
})

describe('statistics schema', () => {
  it('parses the captured answer', () => {
    expect(StatisticsPageSchema.parse(statsFixture).rows).toHaveLength(statsFixture.rows.length)
  })
})

describe('groupStatistics', () => {
  it('makes one object of the counters that share name, id and instance', () => {
    const objects = groupStatistics([
      row('dst.file', 'd_a#0', '/var/log/a', 'processed', '5'),
      row('dst.file', 'd_a#0', '/var/log/a', 'dropped', '1'),
      row('dst.file', 'd_a#0', '/var/log/a', 'queued', '0'),
    ])
    expect(objects).toHaveLength(1)
    expect(objects[0]).toMatchObject({
      type: 'dst.file',
      sourceId: 'd_a#0',
      instance: '/var/log/a',
      processed: 5,
      dropped: 1,
      counters: [
        { name: 'dropped', value: 1 },
        { name: 'processed', value: 5 },
        { name: 'queued', value: 0 },
      ],
    })
  })

  it('keeps apart objects that share a name, an id or have an empty one', () => {
    const objects = groupStatistics([
      row('center', '', 'received', 'processed', '3'),
      row('center', '', 'queued', 'processed', '4'),
      row('source', 's_all', '', 'processed', '1'),
      row('host', 's_all', '', 'processed', '2'),
    ])
    expect(objects).toHaveLength(4)
    expect(new Set(objects.map((o) => o.id)).size).toBe(4)
    expect(objects.filter((o) => o.type === 'center').map((o) => o.source)).toEqual([
      'queued',
      'received',
    ])
  })

  it('does not make up a counter an object lacks', () => {
    const [object] = groupStatistics([row('host', 's_all#0', '', 'stamp', '1796904717')])
    expect(object!.processed).toBeUndefined()
    expect(object!.dropped).toBeUndefined()
    const [zero] = groupStatistics([row('host', 's_all#0', '', 'dropped', '0')])
    expect(zero!.dropped).toBe(0)
  })

  it('names an object by its description, else id, instance or type', () => {
    const sources = groupStatistics([
      row('dst.network', 'd_x#0', 'udp', 'processed', '1', 'Central syslog'),
      row('destination', 'd_local', '', 'processed'),
      row('center', '', 'received', 'processed'),
      row('nothing', '', '', 'processed'),
    ]).map((o) => o.source)
    expect(sources).toEqual(['Central syslog', 'd_local', 'nothing', 'received'])
  })

  it('sorts by source, in natural order, whatever order the rows come in', () => {
    const rows = [
      row('destination', 'd_10', '', 'processed'),
      row('destination', 'd_2', '', 'processed'),
      row('destination', 'D_1', '', 'processed'),
    ]
    const expected = ['D_1', 'd_2', 'd_10']
    expect(groupStatistics(rows).map((o) => o.source)).toEqual(expected)
    expect(groupStatistics([...rows].reverse()).map((o) => o.source)).toEqual(expected)
  })

  it('keeps a counter that is not a number as the firewall wrote it', () => {
    const [object] = groupStatistics([row('x', 'y', '', 'processed', 'n/a')])
    expect(object!.processed).toBe('n/a')
  })

  it('gives the same ids on every call', () => {
    const rows = statsFixture.rows
    const ids = groupStatistics(rows).map((o) => o.id)
    expect(groupStatistics([...rows].reverse()).map((o) => o.id)).toEqual(ids)
  })
})

describe('statistics: list', () => {
  it('groups the captured counters into objects, one per name, id and instance', async () => {
    const store = useSyslogStatisticsStore()
    await store.list.load()
    const keys = new Set(
      statsFixture.rows.map((r) => `${r.SourceName}|${r.SourceId}|${r.SourceInstance}`)
    )
    expect(store.list.rows).toHaveLength(keys.size)
    expect(store.list.rows.length).toBeLessThan(statsFixture.rows.length)
    const lockout = store.list.rows.find((o) => o.sourceId === 'd_local_lockout_auth#0')!
    expect(lockout.type).toBe('dst.program')
    expect(lockout.processed).toBe(116626)
    expect(lockout.counters.length).toBeGreaterThan(5)
    expect(store.isLoaded).toBe(true)
  })

  it('never asks for every row with rowCount -1', async () => {
    await useSyslogStatisticsStore().list.load()
    const [path, search] = vi.mocked(postSearch).mock.calls[0]!
    expect(path).toBe('/syslog/service/stats')
    expect(search?.rowCount).toBeGreaterThan(0)
  })

  it('pages through until it has all rows, without duplicates', async () => {
    const all = Array.from({ length: 5 }, (_, i) => row('destination', `d_${i}`, '', 'processed'))
    // The firewall gives fewer rows than asked, and one row again.
    vi.mocked(postSearch)
      .mockResolvedValueOnce({ total: 5, rows: all.slice(0, 2) })
      .mockResolvedValueOnce({ total: 5, rows: all.slice(1, 4) })
      .mockResolvedValueOnce({ total: 5, rows: all.slice(4) })
    const store = useSyslogStatisticsStore()
    await store.list.load()
    expect(store.list.rows.map((o) => o.sourceId)).toEqual(['d_0', 'd_1', 'd_2', 'd_3', 'd_4'])
    expect(vi.mocked(postSearch).mock.calls.map(([, s]) => s?.current)).toEqual([1, 2, 3])
  })

  it('stops when a page is empty although total says more', async () => {
    vi.mocked(postSearch).mockResolvedValue({ total: 9, rows: [] })
    const store = useSyslogStatisticsStore()
    await store.list.load()
    expect(postSearch).toHaveBeenCalledTimes(1)
    expect(store.list.rows).toEqual([])
    expect(store.list.error).toBeNull()
  })

  it('keeps the rows while it reloads', async () => {
    const store = useSyslogStatisticsStore()
    await store.list.load()
    const before = store.list.rows
    let answer: (value: unknown) => void = () => undefined
    vi.mocked(postSearch).mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const reload = store.list.load()
    expect(store.list.loading).toBe(true)
    expect(store.list.rows).toBe(before)
    answer({ total: 0, rows: [] })
    await reload
    expect(store.list.rows).toEqual([])
  })

  it('says so, and keeps the rows, when a reload fails', async () => {
    const store = useSyslogStatisticsStore()
    await store.list.load()
    const count = store.list.rows.length
    vi.mocked(postSearch).mockRejectedValue(new Error('down'))
    await store.list.load()
    expect(store.list.error).toEqual([
      rendersAs('Could not load the logging statistics.'),
      expect.anything(),
    ])
    expect(store.list.rows).toHaveLength(count)
    expect(store.list.loading).toBe(false)
  })
})
