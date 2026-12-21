import { describe, expect, it } from 'vitest'
import { healthChartSource, healthFormat } from '../healthChart'
import { insightTotalsSource } from '../insightTotals'
import { unboundClientsSource } from '../unboundClients'
import { unboundQueriesSource } from '../unboundQueries'

const lines = (source: { series: { name: string; colorSlot: number }[] }) =>
  source.series.map(({ name, colorSlot }) => [name, colorSlot])

describe('healthChartSource', () => {
  it('has a line per field, each written out in its unit', () => {
    const source = healthChartSource({
      label: 'Memory',
      times: [1000, 2000],
      series: [
        { name: 'user', unit: '%', values: [10, null] },
        { name: 'swap', unit: 'MB', values: [1, 2] },
      ],
    })
    expect(lines(source)).toEqual([
      ['user', 1],
      ['swap', 2],
    ])
    expect(source.dataset.source).toEqual({ time: [1000, 2000], s0: [10, null], s1: [1, 2] })
    expect(source.series[0]!.format!(12)).toBe('12%')
    expect(source.series[1]!.format!(3)).toBe('3 MB')
  })

  it('writes a value without a unit as a number alone', () => {
    expect(healthFormat('')(5)).toBe('5')
  })
})

describe('insightTotalsSource', () => {
  it('names and colours each interface as everywhere else', () => {
    const source = insightTotalsSource(
      [1000],
      [
        { device: 'igb0', name: 'igb0', values: [8] },
        { device: 'igb1', name: 'igb1', values: [null] },
      ],
      {
        nameOf: (device) => ({ igb0: 'LAN', igb1: 'WAN' })[device] ?? device,
        slotOf: (name) => (name === 'WAN' ? 5 : 2),
      }
    )
    expect(lines(source)).toEqual([
      ['LAN', 2],
      ['WAN', 5],
    ])
    expect(source.dataset.source).toEqual({ time: [1000], s0: [8], s1: [null] })
  })
})

describe('unboundQueriesSource', () => {
  it('has all queries and the blocked ones', () => {
    const source = unboundQueriesSource(
      { times: [1000, 2000], total: [10, 20], blocked: [1, 0] },
      { total: 'Total', blocked: 'Blocked' }
    )
    expect(lines(source)).toEqual([
      ['Total', 1],
      ['Blocked', 2],
    ])
    expect(source.dataset.source).toEqual({ time: [1000, 2000], s0: [10, 20], s1: [1, 0] })
  })
})

describe('unboundClientsSource', () => {
  it('names clients by host name, by address where two share one, the rest "other"', () => {
    const source = unboundClientsSource(
      {
        times: [1000],
        clients: [
          { address: '10.0.0.1', name: 'laptop', values: [5] },
          { address: '10.0.0.2', name: 'phone', values: [4] },
          { address: '10.0.0.3', name: 'phone', values: [3] },
          { address: '', name: '', values: [2] },
        ],
      },
      'Other'
    )
    expect(lines(source)).toEqual([
      ['laptop', 1],
      ['10.0.0.2', 2],
      ['10.0.0.3', 3],
      ['Other', 4],
    ])
  })
})
