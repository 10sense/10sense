import { describe, expect, it } from 'vitest'
import { selectorText } from '../selectors'

const options = [
  { value: 'lan', label: 'LAN network' },
  { value: '', label: 'any' },
  { value: 'https', label: 'HTTPS (443)' },
]

describe('selectorText', () => {
  it('shows each value by its label, or as typed', () => {
    expect(selectorText(options, 'lan,10.0.0.0/8')).toBe('LAN network, 10.0.0.0/8')
    expect(selectorText(options, 'https')).toBe('HTTPS (443)')
  })

  it('marks an inverted match', () => {
    expect(selectorText(options, 'lan', true)).toBe('! LAN network')
  })

  it('shows an empty value as the empty option, if there is one', () => {
    expect(selectorText(options, '')).toBe('any')
    expect(selectorText(null, '')).toBe('')
  })
})
