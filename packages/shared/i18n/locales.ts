// Runtime-neutral (no DOM, no Vue): a Node backend negotiates languages the
// same way. Locale files are imported statically in index.ts so a stale
// cached bundle never 404s on a lazily loaded, content-hashed chunk.

export const supportedLocales = ['en'] as const
export type Locale = (typeof supportedLocales)[number]

export const fallbackLocale: Locale = 'en'

const supported: ReadonlySet<string> = new Set(supportedLocales)

/**
 * Resolves a BCP 47 tag to a supported locale: exact tag, then base language
 * (`en-GB` -> `en`), then the fallback. Membership uses a Set rather than `in`
 * so that e.g. `constructor` is never a locale.
 */
export function normalizeLocale(tag: string | null | undefined): Locale {
  if (!tag) return fallbackLocale
  const exact = tag.trim().replace(/_/g, '-')
  if (supported.has(exact)) return exact as Locale
  const base = exact.split('-')[0]?.toLowerCase() ?? ''
  if (supported.has(base)) return base as Locale
  return fallbackLocale
}
