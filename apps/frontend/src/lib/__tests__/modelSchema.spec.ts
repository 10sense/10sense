import { describe, expect, it } from 'vitest'
import { readModel, writeModel } from '../modelForm'
import { bool, defineModel, list, option, options, schemaFields, text } from '../modelSchema'

const model = defineModel({
  enabled: bool(),
  mode: bool({ option: { on: 'yes', off: 'no' } }),
  active: bool({ inverted: true }),
  name: text(),
  serial: text({ readonly: true }),
  action: option(),
  tags: options(),
  networks: list(),
  later: text({ optional: true }),
})

describe('schemaFields', () => {
  it('gives each codec the kind that reads and writes it', () => {
    expect(schemaFields(model)).toEqual([
      { key: 'enabled', kind: 'check' },
      { key: 'mode', kind: 'check', option: { on: 'yes', off: 'no' } },
      { key: 'active', kind: 'check', inverted: true },
      { key: 'name', kind: 'text' },
      { key: 'serial', kind: 'text', readonly: true },
      { key: 'action', kind: 'select' },
      { key: 'tags', kind: 'multi' },
      { key: 'networks', kind: 'tags' },
      { key: 'later', kind: 'text', optional: true },
    ])
  })

  it('reads and writes a record through them', () => {
    const fields = schemaFields(model)
    const { values, options: choices } = readModel(
      {
        enabled: '1',
        active: '0',
        mode: { yes: { value: 'Yes', selected: 1 }, no: { value: 'No', selected: 0 } },
        name: 'lan',
        serial: '7',
        action: { allow: { value: 'Allow', selected: 1 }, deny: { value: 'Deny', selected: 0 } },
        tags: { a: { value: 'A', selected: 1 }, b: { value: 'B', selected: 0 } },
        networks: '10.0.0.0/8,192.168.0.0/16',
      },
      fields
    )
    expect(values).toEqual({
      enabled: true,
      active: true,
      mode: true,
      name: 'lan',
      serial: '7',
      action: 'allow',
      tags: ['a'],
      networks: ['10.0.0.0/8', '192.168.0.0/16'],
    })
    expect(choices.action?.map((o) => o.value)).toEqual(['allow', 'deny'])
    expect(writeModel({ ...values, mode: false }, fields)).toEqual({
      enabled: '1',
      active: '0',
      mode: 'no',
      name: 'lan',
      action: 'allow',
      tags: 'a',
      networks: '10.0.0.0/8,192.168.0.0/16',
    })
  })
})
