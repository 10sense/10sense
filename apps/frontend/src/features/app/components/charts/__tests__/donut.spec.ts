import { describe, expect, it } from 'vitest'
import { sliceShares } from '../donut'

describe('sliceShares', () => {
  it('gives each slice its share of those shown, but not the thin ones', () => {
    expect(sliceShares([60, 30, 8, 2], () => true)).toEqual([0.6, 0.3, 0.08, null])
  })

  it('leaves out a hidden slice, and shares the rest among the others', () => {
    expect(sliceShares([50, 30, 20], (i) => i !== 0)).toEqual([null, 0.6, 0.4])
  })

  it('labels nothing when nothing is shown', () => {
    expect(sliceShares([0, 0], () => true)).toEqual([null, null])
    expect(sliceShares([5], () => false)).toEqual([null])
  })
})
