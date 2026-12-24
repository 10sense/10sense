import { describe, expect, it } from 'vitest'
import { wirelessValidator } from '../models'

const required = { key: 'app.validation.required' }
const length = { key: 'interfaces.wireless.devices.errors.passphrase_length' }

describe('wirelessValidator', () => {
  it.each([
    // mode, WPA, key management, passphrase, failure, required
    ['bss', true, 'WPA-PSK', '', required, true],
    ['bss', true, 'WPA-PSK', '1234567', length, true],
    ['bss', true, 'WPA-PSK', '12345678', null, true],
    ['bss', true, 'WPA-PSK', 'x'.repeat(63), null, true],
    ['bss', true, 'WPA-PSK', 'x'.repeat(64), length, true],
    ['bss', true, 'WPA-PSK WPA-EAP', '', required, true],
    ['hostap', true, 'WPA-PSK', '', required, true],
    // The access point's RADIUS server may be all it uses, but hostapd reads what is there.
    ['hostap', true, 'WPA-EAP', '', null, false],
    ['hostap', true, 'WPA-EAP', 'short', length, false],
    // A client's EAP password has no such length.
    ['bss', true, 'WPA-EAP', '', null, false],
    ['bss', true, 'WPA-EAP', 'short', null, false],
    ['bss', false, 'WPA-PSK', '', null, false],
    ['adhoc', true, 'WPA-PSK', 'short', null, false],
  ])('%s, WPA %s, %s, "%s"', (mode, enable, management, passphrase, failure, needed) => {
    const form = {
      mode,
      'wpa.enable': enable,
      'wpa.wpa_key_mgmt': management,
      'wpa.passphrase': passphrase,
    }
    const failed = wirelessValidator.check(form)
    if (failure) expect(failed).toMatchObject({ 'wpa.passphrase': failure })
    else expect(failed).toEqual({})
    expect(wirelessValidator.required(form)).toEqual(needed ? ['wpa.passphrase'] : [])
  })
})
