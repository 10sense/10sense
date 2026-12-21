import { describe, expect, it } from 'vitest'
import { formatBytes, formatDuration, formatNumber, formatRegion } from '../format'

describe('formatNumber', () => {
  it('groups as the language does', () => {
    expect(formatNumber(1204)).toBe('1,204')
  })
})

describe('formatRegion', () => {
  it('names a country by its code, in any case', () => {
    expect(formatRegion('de')).toBe('Germany')
    expect(formatRegion('DE')).toBe('Germany')
  })

  it('reads a code it does not know, or one that is not a code, as itself', () => {
    expect(formatRegion('aa')).toBe('AA')
    expect(formatRegion('d')).toBe('D')
  })
})

describe('formatBytes', () => {
  it('names binary units as such', () => {
    expect(formatBytes(91_502_896)).toBe('87.26 MiB')
  })

  it('scales by 1024 with Intl units', () => {
    expect(formatBytes(0)).toBe('0 byte')
    expect(formatBytes(1536)).toBe('1.5 KiB')
  })
})

describe('formatDuration', () => {
  it('shows the two largest units', () => {
    expect(formatDuration(0)).toBe('0s')
    expect(formatDuration(45)).toBe('45s')
    expect(formatDuration(190)).toBe('3m 10s')
    expect(formatDuration(2 * 3600 + 5 * 60 + 9)).toBe('2h 5m')
    expect(formatDuration(86400 + 3600 * 3)).toBe('1d 3h')
  })
})
