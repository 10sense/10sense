import { describe, expect, it } from 'vitest'
import { ShaperStatisticsSchema } from '@shared/zod/firewall/shaper.dto'
import { shaperActivity } from '../activity'
import { statistics } from './fixtures'

const parse = (answer: unknown) => ShaperStatisticsSchema.parse(answer).items

describe('shaperActivity', () => {
  it('totals a pipe over its queues’ rules, and gives each queue its share', () => {
    const [download, voice, bulk, idle, upload] = shaperActivity(parse(statistics))
    expect(download).toMatchObject({
      kind: 'pipe',
      number: '10000',
      property: '10.000 Mbit/s',
      delay: '',
      traffic: { packets: 400, bytes: 120000, accessed: 1700000200 },
      share: null,
    })
    expect(voice).toMatchObject({
      kind: 'queue',
      property: '50',
      params: 'q 50 sl. 0 flows (1 buckets) sched 10000 weight 50',
      traffic: { packets: 300, bytes: 30000, accessed: 1700000100 },
      share: { packets: 0.75, bytes: 0.25 },
    })
    expect(voice?.rules).toEqual([
      { key: '1.0', description: 'VoIP', packets: 300, bytes: 30000, accessed: 1700000100 },
    ])
    expect(voice?.flows).toHaveLength(1)
    expect(bulk?.share).toEqual({ packets: 0.25, bytes: 0.75 })
    expect(idle).toMatchObject({ traffic: null, share: null, rules: [] })
    expect(upload).toMatchObject({ kind: 'pipe', delay: '20', traffic: null })
  })

  it('totals the queues of no pipe on their own', () => {
    const nodes = shaperActivity(
      parse({
        status: 'ok',
        items: [
          { type: 'unknown', id: 'XXXXX' },
          {
            type: 'queue',
            id: 'XXXXX.5',
            weight: 1,
            rules: [{ description: 'Stray', pkts: 2, bytes: 20, accessed_epoch: 0 }],
          },
        ],
      })
    )
    expect(nodes.map(({ kind, number }) => [kind, number])).toEqual([
      ['unknown', 'XXXXX'],
      ['queue', 'XXXXX.5'],
    ])
    expect(nodes[1]).toMatchObject({
      property: '1',
      traffic: { packets: 2, bytes: 20, accessed: 0 },
      share: null,
      flows: [],
    })
  })
})
