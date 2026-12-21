import { describe, expect, it } from 'vitest'
import { talkerSource } from '../talkerSamples'
import { trafficSource } from '../trafficSamples'

const interfaces = [
  { id: 'lan', name: 'LAN', colorSlot: 2 },
  { id: 'opt1', name: 'DMZ', colorSlot: 4 },
]
const samples = [
  { time: 1000, interfaceId: 'lan', in: 8, out: 0 },
  { time: 1000, interfaceId: 'opt1', address: '10.0.0.5', in: 0, out: 3 },
]

describe('trafficSource', () => {
  it('has a line per interface shown, of its rates in one direction', () => {
    const source = trafficSource(samples, interfaces, 'in')
    expect(source.rows).toEqual(samples)
    expect(
      source.lines.map(({ name, colorSlot, value, where }) => [name, colorSlot, value, where])
    ).toEqual([
      ['LAN', 2, 'in', [{ dimension: 'interfaceId', '=': 'lan' }]],
      ['DMZ', 4, 'in', [{ dimension: 'interfaceId', '=': 'opt1' }]],
    ])
    expect(source.lines[0]!.format(2_000_000)).toBe('2 Mbps')
  })

  it('has a dot per host with traffic, named by its address', () => {
    const [line] = trafficSource(samples, interfaces, 'out', { hosts: true }).lines
    expect(line).toMatchObject({
      label: 'address',
      where: [
        { dimension: 'interfaceId', '=': 'lan' },
        { dimension: 'out', '>': 0 },
      ],
    })
  })
})

describe('talkerSource', () => {
  it('is one line of a host in one direction, in its interface colour', () => {
    const source = talkerSource([{ time: 1000, in: 1, out: 2 }], 'out', {
      name: 'LAN',
      colorSlot: 3,
    })
    expect(source.lines).toEqual([
      expect.objectContaining({ name: 'LAN', colorSlot: 3, value: 'out' }),
    ])
    expect(source.lines[0]).not.toHaveProperty('where')
  })
})
