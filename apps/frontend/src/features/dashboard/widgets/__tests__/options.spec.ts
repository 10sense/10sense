import { describe, expect, it } from 'vitest'
import { optionValue, optionValues, resolveOptions, type WidgetOptions } from '../options'

const options = {
  gateways: {
    type: 'select_multiple',
    label: 'dashboard.gateways.options.gateways',
    choices: async () => [
      { value: 'a', label: 'A' },
      { value: 'b', label: 'B' },
    ],
    default: (choices) => choices.map((choice) => choice.value),
  },
  mode: {
    type: 'select',
    label: 'dashboard.gateways.options.gateways',
    choices: [{ value: 'x', label: 'X' }],
    default: 'x',
  },
  note: { type: 'textarea', label: 'dashboard.gateways.options.gateways', default: '' },
  stacked: { type: 'checkbox', label: 'dashboard.gateways.options.gateways', default: false },
} satisfies WidgetOptions

describe('widget options', () => {
  it('loads the choices and works out the defaults', async () => {
    const resolved = await resolveOptions(options)

    expect(resolved.gateways?.choices).toHaveLength(2)
    expect(resolved.gateways?.value).toEqual(['a', 'b'])
    expect(resolved.mode?.value).toBe('x')
    expect(resolved.stacked?.value).toBe(false)
  })

  it('reads a stored value as upstream does: empty or stale means the default', async () => {
    const { gateways, note, stacked } = await resolveOptions(options)

    expect(optionValue(gateways!, ['b'])).toEqual(['b'])
    expect(optionValue(gateways!, [])).toEqual(['a', 'b'])
    expect(optionValue(gateways!, ['gone'])).toEqual(['a', 'b'])
    expect(optionValue(gateways!, ['gone', 'a'])).toEqual(['gone', 'a'])
    expect(optionValue(note!, '')).toBe('')
    expect(optionValue(note!, '# hi')).toBe('# hi')
    expect(optionValue(stacked!, true)).toBe(true)
    expect(optionValue(stacked!, undefined)).toBe(false)
  })

  it('reads a whole config, leaving out keys the schema does not name', async () => {
    const resolved = await resolveOptions(options)

    expect(optionValues(resolved, { gateways: ['a'], other: 1 })).toEqual({
      gateways: ['a'],
      mode: 'x',
      note: '',
      stacked: false,
    })
  })
})

describe('dependent selects', () => {
  const health = {
    category: {
      type: 'select',
      label: 'dashboard.health_graph.options.category',
      choices: [
        { value: 'system', label: 'System' },
        { value: 'traffic', label: 'Traffic' },
      ],
      default: 'system',
    },
    subject: {
      type: 'select_dependent',
      label: 'dashboard.health_graph.options.subject',
      dependsOn: 'category',
      choicesByValue: async () => ({
        system: [
          { value: 'system-memory', label: 'Memory' },
          { value: 'system-states', label: 'States' },
        ],
        traffic: [{ value: 'lan', label: 'LAN' }],
      }),
    },
  } satisfies WidgetOptions

  it('keeps a subject of the category, else takes its first', async () => {
    const resolved = await resolveOptions(health)

    expect(optionValues(resolved, { category: 'system', subject: 'system-states' })).toEqual({
      category: 'system',
      subject: 'system-states',
    })
    expect(optionValues(resolved, { category: 'traffic', subject: 'system-states' })).toEqual({
      category: 'traffic',
      subject: 'lan',
    })
    expect(optionValues(resolved, {})).toEqual({ category: 'system', subject: 'system-memory' })
  })
})
