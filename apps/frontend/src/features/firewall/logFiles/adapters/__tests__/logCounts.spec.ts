import { describe, expect, it } from 'vitest'
import { logCountsSource } from '../logCounts'

describe('logCountsSource', () => {
  it('has the counts as categories, most common first, as numbers', () => {
    const source = logCountsSource(
      [
        { label: 'pass', value: 4903 },
        { label: 'block', value: 97 },
      ],
      'Actions'
    )
    expect(source.name).toBe('Actions')
    expect(source.dataset.source).toEqual([
      { label: 'pass', value: 4903 },
      { label: 'block', value: 97 },
    ])
    expect(source.format(4903)).toBe('4,903')
  })
})
