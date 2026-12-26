import { describe, expect, it } from 'vitest'
import { addressContext, singleIp } from '../addressContext'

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

describe('singleIp', () => {
  it.each([
    ['192.0.2.1', '192.0.2.1'],
    ['192.0.2.1:51820', '192.0.2.1'],
    ['192.0.2.1/32', '192.0.2.1'],
    ['2001:DB8::1', '2001:db8::1'],
    ['2001:db8::1/128', '2001:db8::1'],
    ['[2001:db8::1]:51820', '2001:db8::1'],
    ['fe80::1%igb0', 'fe80::1'],
    ['[fe80::1%igb0]:51820', 'fe80::1'],
    ['2001:0db8:0000:0000:0000:0000:0000:0010', '2001:db8::10'],
    ['fe80::%igb0/64', null],
    ['192.0.2.0/24', null],
    ['2001:db8::/64', null],
    ['client.example.com', null],
    ['', null],
  ])('finds in %s the address %s', (text, ip) => expect(singleIp(text)).toBe(ip))
})
