import { describe, expect, it } from 'vitest'
import { endpointText, toEndpoint } from '../connection'

describe('endpoints', () => {
  it.each([
    ['10.0.0.1', '443', '10.0.0.1:443'],
    ['2001:db8::1', 443, '2001:db8::1:[443]'],
    ['10.0.0.1', null, '10.0.0.1'],
    ['10.0.0.1', '', '10.0.0.1'],
    [null, '443', ''],
    [undefined, undefined, ''],
  ])('%s and %s show as "%s"', (addr, port, text) => {
    expect(endpointText(toEndpoint(addr, port))).toBe(text)
  })

  it('has none without an address', () => {
    expect(toEndpoint('', '443')).toBeNull()
  })
})
