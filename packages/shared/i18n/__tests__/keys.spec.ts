import { describe, expect, it } from 'vitest'
import { keySegment, keySegmentPattern } from '../keys'

describe('keySegment', () => {
  it.each([
    ['auth-gen-token', 'auth_gen_token'],
    ['privateKey', 'private_key'],
    ['Key', 'key'],
    ['keyType', 'key_type'],
    ['DNSServer', 'dns_server'],
    ['already_snake', 'already_snake'],
    ['enabled', 'enabled'],
    ['gateway.name', 'gateway_name'],
    ['mtu2', 'mtu2'],
  ])('%s -> %s', (input, expected) => {
    expect(keySegment(input)).toBe(expected)
    expect(expected).toMatch(keySegmentPattern)
  })
})
