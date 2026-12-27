import { blend } from '@/features/app/shellTints'

/** Syslog's severities by name, as the firewall gives them, most severe first. */
export const severities = [
  'Emergency',
  'Alert',
  'Critical',
  'Error',
  'Warning',
  'Notice',
  'Informational',
  'Debug',
] as const

/** What the tints are laid over (the table's surface), their colours, and the text on them. */
const BASES = {
  light: { surface: '#FFFFFF', red: '#B00020', orange: '#F57C00', text: '#000000' },
  dark: { surface: '#212121', red: '#FF5252', orange: '#FB8C00', text: '#FFFFFF' },
}

/**
 * The theme's colours for the rows of a log (plugins/vuetify.ts), `log-<severity>`, with
 * the colour of text on them: the more severe, the stronger. An emergency is all red. The
 * rest, most of a log, have none.
 */
export function severityThemeColors(theme: 'light' | 'dark'): Record<string, string> {
  const { surface, red, orange, text } = BASES[theme]
  return {
    'log-emergency': '#D50000',
    'on-log-emergency': '#FFFFFF',
    'log-alert': blend(red, surface, 0.42),
    'on-log-alert': text,
    'log-critical': blend(red, surface, 0.28),
    'on-log-critical': text,
    'log-error': blend(red, surface, 0.15),
    'on-log-error': text,
    'log-warning': blend(orange, surface, 0.18),
    'on-log-warning': text,
  }
}

/** The class that gives a row the colours of its severity: warnings and worse. */
export function severityClass(name: string): string | undefined {
  const rank = (severities as readonly string[]).indexOf(name)
  return rank === -1 || rank > 4 ? undefined : `bg-log-${name.toLowerCase()}`
}
