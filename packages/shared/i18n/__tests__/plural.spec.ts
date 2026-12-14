import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { i18next } from '..'

// Runs the real runtime (i18next + i18next-icu on i18next 27). Test-only
// bundles are added under `test` so no catalog entry is needed.
const en = {
  items: '{count, plural, =0 {No items} one {# item} other {# items}}',
  both: '{kind, select, gateway {{count, plural, one {# gateway} other {# gateways}}} other {{count} things}}',
  greet: 'Hello {name}',
  escaped: "Use '{'braces'}' and it''s fine",
}
const pl = {
  items: '{count, plural, one {# plik} few {# pliki} many {# plików} other {# pliku}}',
}

beforeAll(() => {
  i18next.addResourceBundle('en', 'test', en)
  i18next.addResourceBundle('pl', 'test', pl)
})
afterAll(() => {
  i18next.removeResourceBundle('en', 'test')
  i18next.removeResourceBundle('pl', 'test')
})

// The test namespace is not in the typed catalog, so use an untyped view of t().
const loose = i18next as unknown as { t(key: string, options: object): string }
const t = (key: string, params?: Record<string, unknown>, lng = 'en') =>
  loose.t(key, { ns: 'test', lng, ...params })

describe('ICU plurals in en', () => {
  it.each([
    [0, 'No items'],
    [1, '1 item'],
    [2, '2 items'],
    [5, '5 items'],
  ])('count %i', (count, expected) => {
    expect(t('items', { count })).toBe(expected)
  })

  it('formats # with locale grouping', () => {
    expect(t('items', { count: 1000 })).toBe('1,000 items')
  })

  it('nests plural inside select', () => {
    expect(t('both', { kind: 'gateway', count: 1 })).toBe('1 gateway')
    expect(t('both', { kind: 'gateway', count: 3 })).toBe('3 gateways')
    expect(t('both', { kind: 'x', count: 3 })).toBe('3 things')
  })

  it('interpolates plain arguments and honours ICU escapes', () => {
    expect(t('greet', { name: 'Ada' })).toBe('Hello Ada')
    expect(t('escaped')).toBe("Use {braces} and it's fine")
  })
})

describe('CLDR plural rules for other languages', () => {
  it.each([
    [1, '1 plik'],
    [2, '2 pliki'],
    [5, '5 plików'],
    [22, '22 pliki'],
    [25, '25 plików'],
  ])('pl count %i', (count, expected) => {
    expect(t('items', { count }, 'pl')).toBe(expected)
  })
})

describe('missing arguments', () => {
  it('does not throw out of t()', () => {
    expect(() => t('greet')).not.toThrow()
    // i18next-icu returns the raw message text instead of throwing, so the UI
    // never blanks and no wrapper is needed.
    expect(t('greet')).toBe('Hello {name}')
  })
})

describe('dates and numbers', () => {
  it('formats a Date argument with ICU {x, time}', () => {
    i18next.addResourceBundle('en', 'test', { when: 'Updated {at, time, medium}' }, true)
    const at = new Date(2026, 11, 10, 13, 5, 9)
    expect(t('when', { at })).toBe('Updated 1:05:09 PM')
  })
})
