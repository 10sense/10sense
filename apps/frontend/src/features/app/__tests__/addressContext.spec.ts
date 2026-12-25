import { describe, expect, it } from 'vitest'
import { addressContext } from '../addressContext'

describe('addressContext', () => {
  it('keeps the name and the facts that are there', () => {
    expect(
      addressContext('vpn-peer', { mac: '', vendor: undefined, hostname: null, identity: 'anna' })
    ).toStrictEqual({ name: 'vpn-peer', identity: 'anna' })
  })

  it.each([
    ['nas.lan', { hostname: 'nas.lan' }],
    ['nas.lan.', { hostname: 'nas.lan' }],
    ['192.0.2.1', {}],
    ['2001:db8::1', {}],
    ['fe80::1%em0', {}],
    [null, {}],
  ])('takes the hostname %s as %o', (hostname, facts) => {
    expect(addressContext('address', { hostname })).toStrictEqual({ name: 'address', ...facts })
  })
})
