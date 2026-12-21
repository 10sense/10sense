import { describe, expect, it } from 'vitest'
import { insightTopSource } from '../insightTop'
import { unboundDomainsSource } from '../unboundDomains'

describe('insightTopSource', () => {
  it('names what is beyond the list, in bytes', () => {
    const source = insightTopSource(
      [
        { label: '443', value: 2048 },
        { label: '', value: 10 },
      ],
      { name: 'Ports', other: 'Other' }
    )
    expect(source.name).toBe('Ports')
    expect(source.dataset.source.map(({ label }) => label)).toEqual(['443', 'Other'])
    expect(source.format(2048)).toMatch(/KiB|kB|KB/)
  })
})

describe('unboundDomainsSource', () => {
  it('has each domain with its count and share as the note', () => {
    const source = unboundDomainsSource([{ domain: 'example.org', total: 12, percentage: 40 }], {
      name: 'Passed',
      note: ({ total, percentage }) => `${total} (${percentage}%)`,
    })
    expect(source.dataset.source).toEqual([{ label: 'example.org', value: 12, note: '12 (40%)' }])
  })
})
