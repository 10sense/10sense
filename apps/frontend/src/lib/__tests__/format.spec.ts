import { describe, expect, it } from 'vitest'
import {
  formatBytes,
  formatDuration,
  formatNumber,
  formatRegion,
  formatRelativeTime,
} from '../format'

describe('formatNumber', () => {
  it('groups as the language does', () => {
    expect(formatNumber(1204)).toBe('1,204')
  })
})

describe('formatRelativeTime', () => {
  const day = 86_400_000
  it('counts in the largest unit that fits, in years only from two on', () => {
    expect(formatRelativeTime(3 * 3_600_000)).toBe('in 3 hours')
    expect(formatRelativeTime(-400 * day)).toBe('400 days ago')
    expect(formatRelativeTime(20_814 * day)).toBe('in 56 years')
    expect(formatRelativeTime(-800 * day)).toBe('2 years ago')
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
