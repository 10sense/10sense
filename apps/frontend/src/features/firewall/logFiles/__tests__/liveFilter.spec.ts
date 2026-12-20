import { describe, expect, it } from 'vitest'
import { FirewallLogEntrySchema } from '@shared/zod/firewall/log.dto'
import {
  actionColor,
  actionRowColor,
  entryFields,
  filterText,
  hostPort,
  parseFilter,
  passes,
  shows,
  toLiveEntry,
  type LiveFilter,
} from '../liveFilter'
import { entry } from './fixtures'

const live = (fields: Record<string, string> = {}) =>
  toLiveEntry(FirewallLogEntrySchema.parse(entry('d1', fields)))
const filter = (text: string) => parseFilter(text)!

describe('toLiveEntry', () => {
  it('keeps every field as text, but not the list of them', () => {
    const { id, time, fields } = live()
    expect(id).toBe('d1')
    expect(time).toBe(new Date(2026, 11, 10, 21, 16, 28).getTime())
    expect(fields).toMatchObject({ src: '10.0.0.3', __host__: 'firewall.example' })
    expect(fields).not.toHaveProperty('__spec__')
  })
})

describe('hostPort', () => {
  it('writes an address with its port as upstream', () => {
    expect(hostPort(live(), 'src')).toBe('10.0.0.3:123')
    expect(hostPort(live({ ipversion: '6', dst: '2001:db8::1' }), 'dst')).toBe('[2001:db8::1]:123')
    expect(hostPort(live({ srcport: '' }), 'src')).toBe('10.0.0.3')
    expect(hostPort(live(), 'src', 'ntp.example')).toBe('ntp.example:123')
  })
})

describe('passes', () => {
  const { fields } = live()
  it('contains: a case-insensitive pattern; an invalid one matches nothing', () => {
    expect(passes(fields, filter('label~FIREWALL host'))).toBe(true)
    expect(passes(fields, filter('src~^10\\.0'))).toBe(true)
    expect(passes(fields, filter('src~('))).toBe(false)
    expect(passes(fields, filter('src!~('))).toBe(true)
    expect(passes(fields, filter('src!~^10'))).toBe(false)
  })

  it('is: the whole value, in any case', () => {
    expect(passes(fields, filter('action=PASS'))).toBe(true)
    expect(passes(fields, filter('action=pas'))).toBe(false)
    expect(passes(fields, filter('action!=block'))).toBe(true)
  })

  it('a combined field: either of its fields, or negated both', () => {
    expect(passes(fields, filter('__addr__=192.0.2.10'))).toBe(true)
    expect(passes(fields, filter('__addr__!=192.0.2.10'))).toBe(false)
    expect(passes(fields, filter('__port__!=53'))).toBe(true)
  })
})

describe('shows', () => {
  const { fields } = live()
  const filters: LiveFilter[] = [filter('action=block'), filter('dstport=123')]
  it('needs the search in a field, and all filters, or with any one', () => {
    expect(shows(fields, [], false, ' UDP ')).toBe(true)
    expect(shows(fields, [], false, 'tcp')).toBe(false)
    expect(shows(fields, filters, false, '')).toBe(false)
    expect(shows(fields, filters, true, '')).toBe(true)
  })

  it('looks at host names once they are looked up', () => {
    const names = new Map([['192.0.2.10', 'ntp.example']])
    const withNames = entryFields(live(), names)
    expect(withNames).toMatchObject({ srchostname: '', dsthostname: 'ntp.example' })
    expect(shows(withNames, [filter('dsthostname~ntp')], false, '')).toBe(true)
    expect(entryFields(live(), null)).not.toHaveProperty('dsthostname')
  })
})

describe('filter text', () => {
  it('reads back what it writes, and refuses what is not a filter', () => {
    for (const text of ['src~10.0', 'action!=pass', 'label=a=b', '__port__!~^4']) {
      expect(filterText(parseFilter(text)!)).toBe(text)
    }
    expect(parseFilter('label=a=b')).toEqual({ field: 'label', operator: '=', value: 'a=b' })
    expect(parseFilter('nope~1')).toBeNull()
    expect(parseFilter('src')).toBeNull()
  })
})

describe('actionColor', () => {
  it('colours passed, translated and blocked entries', () => {
    expect(['pass', 'rdr', 'block', 'other'].map(actionColor)).toEqual([
      'success',
      'info',
      'error',
      undefined,
    ])
  })

  it('tints the rows the same way, a blocked one in the row tint for danger', () => {
    expect(['pass', 'binat', 'block', 'other'].map(actionRowColor)).toEqual([
      'success',
      'info',
      'danger',
      undefined,
    ])
  })
})
