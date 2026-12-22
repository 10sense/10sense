import { describe, expect, it } from 'vitest'
import { MIN_ROWS, toPixels, toRows } from '../rows'

describe('dashboard rows', () => {
  it('takes the rows closest to a height upstream stored', () => {
    expect(toRows(330, 64)).toBe(5)
    expect(toRows(400, 64)).toBe(6)
    expect(toRows(450, 64)).toBe(7)
  })

  it('keeps a tile at least its least rows high', () => {
    expect(toRows(40, 64)).toBe(MIN_ROWS)
    expect(toRows(120, 64, 3)).toBe(3)
  })

  it('stores rows as upstream pixels that read back as the same rows', () => {
    for (const rows of [2, 3, 5, 8]) {
      for (const row of [64, 56, 72.5]) {
        expect(toRows(toPixels(rows, row), row)).toBe(rows)
      }
    }
  })
})
