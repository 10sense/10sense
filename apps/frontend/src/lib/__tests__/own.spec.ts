import { describe, expect, it } from 'vitest'
import { own } from '../own'

describe('own', () => {
  it('finds a record’s own values, not those it inherits', () => {
    const errors: Record<string, string> = { start_addr: 'Required' }
    expect(own(errors, 'start_addr')).toBe('Required')
    expect(own(errors, 'constructor')).toBeUndefined()
    expect(own({ constructor: 'lan' }, 'constructor')).toBe('lan')
  })
})
