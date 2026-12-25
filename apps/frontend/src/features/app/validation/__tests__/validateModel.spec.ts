import { describe, expect, it } from 'vitest'
import type { ModelRules } from '@shared/api/modelRules'
import type { ModelField, ModelValues } from '@/lib/model/wire'
import { inputModeOf } from '../fieldTypes'
import { isIpv6 } from '../net'
import { requiredFields, validateModel } from '../validateModel'

const text = (key: string): ModelField => ({ key, kind: 'text' })

/** The message keys by field, of one rule set over text fields. */
function check(rules: ModelRules, values: ModelValues, fields = Object.keys(values).map(text)) {
  return Object.fromEntries(
    Object.entries(validateModel(values, fields, rules)).map(([key, message]) => [
      key,
      'key' in message ? message.key : message.text,
    ])
  )
}

describe('validateModel', () => {
  it('finds no rule for a field named like an Object member', () => {
    // Dnsmasq's DHCP ranges have a `constructor` field.
    const values = { constructor: 'lan', toString: '' }
    expect(check({}, values)).toEqual({})
    expect(requiredFields(values, Object.keys(values).map(text), {})).toEqual([])
  })

  it('requires a value, and checks a type only when there is one', () => {
    const rules: ModelRules = {
      port: { type: 'IntegerField', required: true },
      ttl: { type: 'IntegerField' },
    }
    expect(check(rules, { port: ' ', ttl: '' })).toEqual({ port: 'app.validation.required' })
  })

  it('checks numbers against their range', () => {
    const rules: ModelRules = {
      a: { type: 'IntegerField', min: 0, max: 10 },
      b: { type: 'NumericField', min: 1 },
    }
    expect(check(rules, { a: '11', b: '0.5' })).toEqual({
      a: 'app.validation.range',
      b: 'app.validation.at_least',
    })
    expect(check(rules, { a: 'x', b: '1.5' })).toEqual({ a: 'app.validation.integer' })
  })

  it('checks the mask, case-insensitive where upstream is', () => {
    const rules: ModelRules = { domain: { mask: { source: '^[a-z.]+$', flags: 'i' } } }
    expect(check(rules, { domain: 'Lab.Example' })).toEqual({})
    expect(check(rules, { domain: 'lab_example' })).toEqual({ domain: 'app.validation.format' })
  })

  it('checks addresses and networks as the field allows them', () => {
    const ip: ModelRules = { server: { type: 'NetworkField', options: { NetMaskAllowed: 'N' } } }
    expect(check(ip, { server: '10.0.0.2' })).toEqual({})
    expect(check(ip, { server: '10.0.0.0/8' })).toEqual({ server: 'app.validation.ip' })
    expect(check(ip, { server: '10.0.0.256' })).toEqual({ server: 'app.validation.ip' })

    const networks: ModelRules = {
      networks: { type: 'NetworkField', options: { NetMaskRequired: 'Y', WildcardEnabled: 'N' } },
    }
    expect(check(networks, { networks: '10.0.0.0/8,fd00::/8' })).toEqual({})
    expect(check(networks, { networks: '10.0.0.0/8,10.1.0.1' })).toEqual({
      networks: 'app.validation.list_item',
    })
    expect(check(networks, { networks: 'any' })).toEqual({
      networks: 'app.validation.network_required',
    })
  })

  it('reads IPv6 addresses as PHP does', () => {
    for (const valid of [
      '::',
      '::1',
      'fd00:abcd::1',
      '2001:db8::10:20',
      '::ffff:10.0.0.1',
      '1:2:3:4:5:6:7:8',
    ]) {
      expect(isIpv6(valid), valid).toBe(true)
    }
    for (const invalid of ['1::2::3', '1:2:3:4:5:6:7:8:9', 'fd00:abcd::12345', ':::', '10.0.0.1']) {
      expect(isIpv6(invalid), invalid).toBe(false)
    }
  })

  it('checks host names with the wildcards and addresses the field allows', () => {
    const rules: ModelRules = {
      hostname: {
        type: 'HostnameField',
        options: { HostWildcardAllowed: 'Y', IsDNSName: 'Y', IpAllowed: 'N' },
      },
    }
    expect(check(rules, { hostname: '*' })).toEqual({})
    expect(check(rules, { hostname: 'nas' })).toEqual({})
    expect(check(rules, { hostname: '10.0.0.1' })).toEqual({ hostname: 'app.validation.hostname' })
    expect(check(rules, { hostname: 'my host' })).toEqual({ hostname: 'app.validation.hostname' })

    const strict: ModelRules = { mx: { type: 'HostnameField' } }
    expect(check(strict, { mx: 'mail_1.lab' })).toEqual({ mx: 'app.validation.hostname_or_ip' })
    expect(check(strict, { mx: '10.0.0.1' })).toEqual({})
  })

  it('checks ports, ranges and names as the field allows them', () => {
    expect(check({ port: { type: 'PortField' } }, { port: '65536' })).toEqual({
      port: 'app.validation.port',
    })
    const ranges: ModelRules = { port: { type: 'PortField', options: { EnableRanges: 'Y' } } }
    expect(check(ranges, { port: '8000-8080' })).toEqual({})
    expect(check(ranges, { port: '8080-8000' })).toEqual({ port: 'app.validation.port_range' })
  })

  it('keeps descriptions to 255 characters on one line', () => {
    const rules: ModelRules = { description: { type: 'DescriptionField' } }
    expect(check(rules, { description: 'x'.repeat(256) })).toEqual({
      description: 'app.validation.too_long',
    })
    expect(check(rules, { description: 'a\nb' })).toEqual({
      description: 'app.validation.one_line',
    })
  })

  it('requires a field while another one has a value (SetIf)', () => {
    const rules: ModelRules = {
      mx: { type: 'HostnameField', constraints: [{ type: 'SetIf', field: 'rr', check: 'MX' }] },
    }
    expect(check(rules, { rr: 'MX', mx: '' })).toEqual({ mx: 'app.validation.required' })
    expect(check(rules, { rr: 'A', mx: '' })).toEqual({})
    // The other field is not in the form: only the firewall knows it.
    expect(check(rules, { mx: '' })).toEqual({})
  })

  it('requires one of two fields when SetIf checks for an empty one', () => {
    const rules: ModelRules = {
      hostname: { constraints: [{ type: 'SetIf', field: 'domain', check: '' }] },
      domain: { constraints: [{ type: 'SetIf', field: 'hostname', check: '' }] },
    }
    expect(check(rules, { hostname: '', domain: '' })).toEqual({
      hostname: 'app.validation.required',
      domain: 'app.validation.required',
    })
    expect(check(rules, { hostname: 'files', domain: '' })).toEqual({})
  })

  it('checks the other constraints between fields', () => {
    expect(
      check({ a: { constraints: [{ type: 'Depend', fields: ['b'] }] } }, { a: '', b: 'x' })
    ).toEqual({ a: 'app.validation.required' })
    expect(
      check(
        { a: { constraints: [{ type: 'AllOrNone', fields: ['b', 'c'] }] } },
        { a: 'x', b: 'y', c: '' }
      )
    ).toEqual({ a: 'app.validation.all_or_none' })
    expect(
      check(
        { a: { constraints: [{ type: 'SingleSelect', fields: ['b'], required: true }] } },
        { a: '', b: '' }
      )
    ).toEqual({ a: 'app.validation.single_select_required' })
    expect(
      check(
        { a: { constraints: [{ type: 'ComparedTo', field: 'b', operator: 'lt' }] } },
        { a: '5', b: '3' }
      )
    ).toEqual({ a: 'app.validation.compared' })
  })

  it('checks values as the firewall receives them, and only the fields of the form', () => {
    const fields: ModelField[] = [
      { key: 'enabled', kind: 'check' },
      { key: 'networks', kind: 'tags' },
    ]
    const rules: ModelRules = {
      networks: { type: 'NetworkField', required: true },
      absent: { required: true },
    }
    expect(check(rules, { enabled: true, networks: ['10.0.0.0/8', 'bad'] }, fields)).toEqual({
      networks: 'app.validation.list_item',
    })
    expect(check(rules, { enabled: true, networks: [] }, fields)).toEqual({
      networks: 'app.validation.required',
    })
  })

  it('lists the fields that must have a value, given the others', () => {
    const rules: ModelRules = {
      domain: { required: true },
      mx: { constraints: [{ type: 'SetIf', field: 'rr', check: 'MX' }] },
      ttl: { type: 'IntegerField' },
    }
    const fields = ['domain', 'rr', 'mx', 'ttl'].map(text)
    const values = { domain: 'lab', rr: 'A', mx: '', ttl: '' }
    expect(requiredFields(values, fields, rules)).toEqual(['domain'])
    expect(requiredFields({ ...values, rr: 'MX' }, fields, rules)).toEqual(['domain', 'mx'])
    expect(requiredFields({ ...values, rr: 'MX' }, fields, rules, ['mx'])).toEqual(['domain'])
  })
})

describe('inputModeOf', () => {
  it('gives digits to a field that only takes a number', () => {
    expect(inputModeOf({ type: 'IntegerField', min: 1, max: 65535 })).toBe('numeric')
    expect(inputModeOf({ type: 'AutoNumberField' })).toBe('numeric')
    expect(inputModeOf({ type: 'NumericField' })).toBe('decimal')
    expect(inputModeOf({ type: 'PortField' })).toBe('numeric')
  })

  it('leaves the keyboard alone where more than digits can be typed', () => {
    // Those keyboards have no minus sign.
    expect(inputModeOf({ type: 'IntegerField', min: -1 })).toBeUndefined()
    expect(inputModeOf({ type: 'PortField', options: { EnableRanges: 'Y' } })).toBeUndefined()
    expect(inputModeOf({ type: 'PortField', options: { EnableWellKnown: 'Y' } })).toBeUndefined()
    expect(inputModeOf({ type: 'HostnameField' })).toBeUndefined()
    expect(inputModeOf({})).toBeUndefined()
  })
})
