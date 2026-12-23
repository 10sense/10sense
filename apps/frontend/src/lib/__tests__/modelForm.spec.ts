import { describe, expect, it } from 'vitest'
import { nodeOf, readModel, writeModel, type ModelField } from '../modelForm'

const fields: ModelField[] = [
  { key: 'enabled', kind: 'check' },
  { key: 'general.port', kind: 'number' },
  { key: 'rr', kind: 'select' },
  { key: 'type', kind: 'multi' },
  { key: 'aliases', kind: 'tags' },
  { key: 'networks', kind: 'tags' },
  { key: 'safesearch', kind: 'check', optional: true },
]

const node = {
  enabled: '1',
  general: { port: '53' },
  rr: { A: { value: 'A (IPv4 address)', selected: 1 }, MX: { value: 'MX', selected: 0 } },
  type: { '': { value: 'None', selected: 0 }, ag: { value: 'AdGuard', selected: 1 } },
  aliases: { '': { value: '', selected: 1 } },
  networks: '10.0.0.0/8,192.168.0.0/16',
}

describe('model forms', () => {
  it('reads the values and the options of each kind of field', () => {
    const { values, options } = readModel(node, fields)
    expect(values).toEqual({
      enabled: true,
      'general.port': '53',
      rr: 'A',
      type: ['ag'],
      aliases: [],
      networks: ['10.0.0.0/8', '192.168.0.0/16'],
    })
    expect(options.rr).toEqual([
      { value: 'A', label: 'A (IPv4 address)' },
      { value: 'MX', label: 'MX' },
    ])
    // The "None" entry of a multiple choice is not an option of its own.
    expect(options.type).toEqual([{ value: 'ag', label: 'AdGuard' }])
  })

  it('skips an optional field that the firewall does not have', () => {
    expect(readModel(node, fields).values).not.toHaveProperty('safesearch')
    expect(readModel({ ...node, safesearch: '0' }, fields).values.safesearch).toBe(false)
  })

  it('writes the values nested, with booleans as "0"/"1" and lists as CSV', () => {
    const { values } = readModel(node, fields)
    expect(writeModel({ ...values, enabled: false }, fields)).toEqual({
      enabled: '0',
      general: { port: '53' },
      rr: 'A',
      type: 'ag',
      aliases: '',
      networks: '10.0.0.0/8,192.168.0.0/16',
    })
  })

  it('reads and writes a list joined by its own separator', () => {
    const lines: ModelField[] = [{ key: 'content', kind: 'tags', separator: '\n' }]
    expect(readModel({ content: '10.0.0.1\n10.0.0.2' }, lines).values.content).toEqual([
      '10.0.0.1',
      '10.0.0.2',
    ])
    expect(writeModel({ content: ['10.0.0.1', '10.0.0.2'] }, lines)).toEqual({
      content: '10.0.0.1\n10.0.0.2',
    })
  })

  it('finds the record in a get response', () => {
    expect(nodeOf({ host: { enabled: '1' } }, 'host')).toEqual({ enabled: '1' })
    expect(() => nodeOf({ alias: {} }, 'host')).toThrow()
  })
})

describe('inverted switches', () => {
  const inverted: ModelField[] = [{ key: 'disabled', kind: 'check', inverted: true }]
  it.each([
    ['0', true],
    ['1', false],
  ])('reads and writes "%s" as %s', (wire, checked) => {
    const { values } = readModel({ disabled: wire }, inverted)
    expect(values).toEqual({ disabled: checked })
    expect(writeModel(values, inverted)).toEqual({ disabled: wire })
  })
})

describe('option switches', () => {
  const field: ModelField = { key: 'type', kind: 'check', option: { on: 'dot', off: 'forward' } }
  it('reads and writes a two-value option as a switch', () => {
    const node = {
      type: { dot: { value: 'DoT', selected: 0 }, forward: { value: 'Fwd', selected: 1 } },
    }
    expect(readModel(node, [field]).values.type).toBe(false)
    expect(writeModel({ type: true }, [field])).toEqual({ type: 'dot' })
    expect(writeModel({ type: false }, [field])).toEqual({ type: 'forward' })
  })
})
