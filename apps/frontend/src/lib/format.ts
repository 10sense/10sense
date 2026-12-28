import { i18next } from '@shared/i18n'

// Locale-aware formatting. Never hand-format dates, numbers, sizes or lists:
// the active language decides separators, units and grouping.

/** A plain list of values: "a, b, c". */
export function formatList(items: string[]): string {
  return new Intl.ListFormat(i18next.language, { type: 'unit', style: 'long' }).format(items)
}

// A formatter is costly to make, and a table formats thousands of numbers.
const numberFormats = new Map<string, Intl.NumberFormat>()

/** A number as the language writes it: "1,204". */
export function formatNumber(value: number): string {
  const language = i18next.language
  let format = numberFormats.get(language)
  if (!format) numberFormats.set(language, (format = new Intl.NumberFormat(language)))
  return format.format(value)
}

// Region names are costly to make too: one per language.
const regionNames = new Map<string, Intl.DisplayNames>()

/**
 * A country by its ISO 3166 code, in the language: "de" is "Germany". A code
 * `Intl` does not know reads as itself, in capitals.
 */
export function formatRegion(code: string): string {
  const language = i18next.language
  let names = regionNames.get(language)
  if (!names) {
    names = new Intl.DisplayNames(language, { type: 'region', fallback: 'none' })
    regionNames.set(language, names)
  }
  // `Intl` knows a code in capitals only: "de" has no name.
  const region = code.toUpperCase()
  try {
    return names.of(region) ?? region
  } catch {
    // Not a well-formed code: `of` throws a RangeError.
    return region
  }
}

// `Intl` has no binary units. Their symbols are the same in every language.
const byteUnits = ['byte', 'KiB', 'MiB', 'GiB', 'TiB'] as const

/** A size in bytes, scaled by 1024: "1.5 MiB". */
export function formatBytes(bytes: number): string {
  let size = bytes
  let unit = 0
  while (Math.abs(size) >= 1024 && unit < byteUnits.length - 1) {
    size /= 1024
    unit++
  }
  if (unit === 0) {
    return new Intl.NumberFormat(i18next.language, {
      style: 'unit',
      unit: 'byte',
      unitDisplay: 'short',
      maximumFractionDigits: 0,
    }).format(size)
  }
  const number = new Intl.NumberFormat(i18next.language, { maximumFractionDigits: 2 }).format(size)
  return `${number} ${byteUnits[unit]}`
}

const durationUnits = [
  { unit: 'day', seconds: 86400 },
  { unit: 'hour', seconds: 3600 },
  { unit: 'minute', seconds: 60 },
  { unit: 'second', seconds: 1 },
] as const

/**
 * A duration in seconds as its two largest non-zero-leading units: "2h 5m",
 * "3m 10s", "45s". Uses `Intl` units, so letters and order follow the language.
 */
export function formatDuration(totalSeconds: number): string {
  let rest = Math.max(0, Math.floor(totalSeconds))
  const found = durationUnits.findIndex((u) => rest >= u.seconds)
  const first = found < 0 ? durationUnits.length - 1 : found
  const parts = durationUnits.slice(first, first + 2).map(({ unit, seconds }) => {
    const value = Math.floor(rest / seconds)
    rest -= value * seconds
    return new Intl.NumberFormat(i18next.language, {
      style: 'unit',
      unit,
      unitDisplay: 'narrow',
    }).format(value)
  })
  return new Intl.ListFormat(i18next.language, { type: 'unit', style: 'narrow' }).format(parts)
}

/** A measured value, with as many digits as tell something: "0.0123", "12.3", "12.3K". */
export function formatMeasure(value: number): string {
  const size = Math.abs(value)
  const options: Intl.NumberFormatOptions =
    size >= 10_000
      ? { notation: 'compact', maximumFractionDigits: 1 }
      : size >= 1 || size === 0
        ? { maximumFractionDigits: 1 }
        : { maximumSignificantDigits: 3 }
  return new Intl.NumberFormat(i18next.language, options).format(value)
}

// `Intl` writes "Mb/s". These symbols are the same in every language.
const bitrateUnits = ['bps', 'kbps', 'Mbps', 'Gbps', 'Tbps'] as const

/** Bits per second, scaled by 1000: "31.4 Mbps". */
export function formatBitrate(bits: number): string {
  let size = bits
  let unit = 0
  while (Math.abs(size) >= 1000 && unit < bitrateUnits.length - 1) {
    size /= 1000
    unit++
  }
  const number = new Intl.NumberFormat(i18next.language, {
    maximumFractionDigits: unit === 0 ? 0 : 1,
  }).format(size)
  return `${number} ${bitrateUnits[unit]}`
}

/** A share from 0 to 1: "14.9%", or with more `digits` for small shares ("0.03%"). */
export function formatPercent(share: number, digits = 1): string {
  return new Intl.NumberFormat(i18next.language, {
    style: 'percent',
    maximumFractionDigits: digits,
  }).format(share)
}

/** A time in milliseconds: "12/11/2026, 09:14:58". */
export function formatDateTime(time: number): string {
  return new Intl.DateTimeFormat(i18next.language, {
    dateStyle: 'short',
    timeStyle: 'medium',
  }).format(time)
}

const relativeUnits = [
  ['day', 86_400_000],
  ['hour', 3_600_000],
  ['minute', 60_000],
  ['second', 1000],
] as const
const YEAR = 365.25 * 86_400_000

/**
 * A distance in time in milliseconds, negative for the past: "5 seconds ago",
 * "now". In days up to two years, then in years.
 */
export function formatRelativeTime(distance: number): string {
  const format = new Intl.RelativeTimeFormat(i18next.language, { numeric: 'auto' })
  if (Math.abs(distance) >= 2 * YEAR) return format.format(Math.trunc(distance / YEAR), 'year')
  const [unit, size] = relativeUnits.find(([, size]) => Math.abs(distance) >= size) ?? [
    'second',
    1000,
  ]
  return format.format(Math.trunc(distance / size), unit)
}
