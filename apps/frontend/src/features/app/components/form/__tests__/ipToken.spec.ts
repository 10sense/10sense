import { describe, expect, it } from 'vitest'
import { mergeTokens, parseIp, splitTokens } from '../ipToken'

const rules = { subnets: true, ipv4: true, ipv6: true }

describe('parseIp', () => {
  it('adds a host prefix to bare addresses when subnets are on', () => {
    expect(parseIp('6.6.6.6', rules)).toEqual({ ok: true, value: '6.6.6.6/32' })
    expect(parseIp('2001:db8::1', rules)).toEqual({ ok: true, value: '2001:db8::1/128' })
    expect(parseIp('7.7.7.7/24', rules)).toEqual({ ok: true, value: '7.7.7.7/24' })
    expect(parseIp('6.6.6.6', { ...rules, subnets: false })).toEqual({
      ok: true,
      value: '6.6.6.6',
    })
  })

  it.each(['0.0.0.', '256.1.1.1', '01.2.3.4', '1.2.3.4/33', '1.2.3.4/', '::/129', 'a]:1', 'fe80:'])(
    'rejects %s',
    (text) => expect(parseIp(text, rules).ok).toBe(false)
  )

  it('accepts listed keywords', () => {
    const withKeyword = { ...rules, keywords: ['dynamic'] }
    expect(parseIp('dynamic', withKeyword)).toEqual({ ok: true, value: 'dynamic' })
    expect(parseIp('dynamic', rules).ok).toBe(false)
  })

  it('honours the family and subnet rules', () => {
    expect(parseIp('::1', { ...rules, ipv6: false }).ok).toBe(false)
    expect(parseIp('1.1.1.1', { ...rules, ipv4: false }).ok).toBe(false)
    expect(parseIp('1.1.1.0/24', { ...rules, subnets: false }).ok).toBe(false)
  })
})

describe('splitTokens', () => {
  it('splits on spaces, commas and line breaks, and normalizes the valid pieces', () => {
    expect(splitTokens(' 6.6.6.6, 7.7.7.0/24,,\n2001:db8::1\t', rules)).toEqual({
      valid: ['6.6.6.6/32', '7.7.7.0/24', '2001:db8::1/128'],
      rejected: [],
    })
  })

  it('keeps the rejected pieces as typed, in order', () => {
    expect(splitTokens('nonsense 1.1.1.1 1.2.3.4/33', rules)).toEqual({
      valid: ['1.1.1.1/32'],
      rejected: ['nonsense', '1.2.3.4/33'],
    })
  })

  it('goes by the rules it is given', () => {
    const hosts = { ...rules, subnets: false, ipv6: false, hostnames: true }
    expect(splitTokens('vpn.example.com,1.1.1.1,::1', hosts)).toEqual({
      valid: ['vpn.example.com', '1.1.1.1'],
      rejected: ['::1'],
    })
  })

  it.each(['', ' , '])('finds nothing in "%s"', (text) =>
    expect(splitTokens(text, rules)).toEqual({ valid: [], rejected: [] })
  )
})

describe('mergeTokens', () => {
  it('adds each token once with multiple, after the current ones', () => {
    expect(mergeTokens(['a', 'b'], ['c', 'a', 'c'], true)).toEqual(['a', 'b', 'c'])
  })

  it('replaces the current token by the last one otherwise', () => {
    expect(mergeTokens(['a'], ['b', 'c'], false)).toEqual(['c'])
  })

  it.each([true, false])(
    'keeps the current tokens when nothing is added (multiple: %s)',
    (multiple) => expect(mergeTokens(['a'], [], multiple)).toEqual(['a'])
  )
})
