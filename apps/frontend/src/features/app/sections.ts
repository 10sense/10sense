import type { ParseKeys } from 'i18next'
import {
  mdiChartLine,
  mdiCog,
  mdiCogs,
  mdiHelpCircle,
  mdiLan,
  mdiLock,
  mdiPower,
  mdiRoutes,
  mdiShieldHalfFull,
  mdiSpeedometer,
} from '@mdi/js'

/** A tier 0 section: one item in the nav rail. Its URL is `/<id>`. */
export interface Section {
  id: string
  icon: string
  position: 'top' | 'bottom'
  /** Has a place in the bottom bar of small screens; the others are under its More. */
  bar?: boolean
}

// Fixed list. The texts of a section are in
// the catalog under `app.sections.<id>` (see `sectionKey`).
export const sections: readonly Section[] = [
  { id: 'dashboard', icon: mdiSpeedometer, position: 'top', bar: true },
  { id: 'reporting', icon: mdiChartLine, position: 'top', bar: true },
  { id: 'interfaces', icon: mdiLan, position: 'top' },
  { id: 'routing', icon: mdiRoutes, position: 'top' },
  { id: 'firewall', icon: mdiShieldHalfFull, position: 'top' },
  { id: 'vpn', icon: mdiLock, position: 'top', bar: true },
  { id: 'services', icon: mdiCogs, position: 'top', bar: true },
  { id: 'settings', icon: mdiCog, position: 'bottom' },
  { id: 'power', icon: mdiPower, position: 'bottom' },
  { id: 'help', icon: mdiHelpCircle, position: 'bottom' },
]

/** Texts of a section, all complete strings (see `app.sections.<id>` in the catalog). */
export type SectionText = 'label' | 'navigation'

/** Catalog key of a section's text. The ids are the fixed list above, so the key exists. */
export const sectionKey = (id: string, text: SectionText) =>
  `app.sections.${id}.${text}` as ParseKeys

/** The section a path belongs to: its first segment. */
export function sectionForPath(path: string): Section | undefined {
  const id = path.split('/')[1]
  return sections.find((s) => s.id === id)
}

/** True when `path` is `target` or below it (`/a/b` is under `/a`). */
export function isPathUnder(path: string, target: string): boolean {
  return path === target || path.startsWith(target.endsWith('/') ? target : `${target}/`)
}
