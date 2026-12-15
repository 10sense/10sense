import { i18next } from '@shared/i18n'

/** A date from seconds since the epoch, in the language's own way; '–' when there is none. */
export function formatCertificateDate(seconds: number | null): string {
  if (seconds === null) return '–'
  return new Intl.DateTimeFormat(i18next.language, { dateStyle: 'medium' }).format(
    new Date(seconds * 1000)
  )
}
