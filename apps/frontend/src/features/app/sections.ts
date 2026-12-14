import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import type { ParseKeys } from 'i18next'
import {
  faChartLine,
  faCircleQuestion,
  faGaugeHigh,
  faGear,
  faGears,
  faLock,
  faNetworkWired,
  faPowerOff,
  faRoute,
  faShieldHalved,
} from '@fortawesome/free-solid-svg-icons'

/** A tier 0 section: one item in the nav rail. Its URL is `/<id>`. */
export interface Section {
  id: string
  icon: IconDefinition
  position: 'top' | 'bottom'
}

// Fixed list. The texts of a section are in
// the catalog under `app.sections.<id>` (see `sectionKey`).
export const sections: readonly Section[] = [
  { id: 'dashboard', icon: faGaugeHigh, position: 'top' },
  { id: 'reporting', icon: faChartLine, position: 'top' },
  { id: 'interfaces', icon: faNetworkWired, position: 'top' },
  { id: 'routing', icon: faRoute, position: 'top' },
  { id: 'firewall', icon: faShieldHalved, position: 'top' },
  { id: 'vpn', icon: faLock, position: 'top' },
  { id: 'services', icon: faGears, position: 'top' },
  { id: 'settings', icon: faGear, position: 'bottom' },
  { id: 'power', icon: faPowerOff, position: 'bottom' },
  { id: 'help', icon: faCircleQuestion, position: 'bottom' },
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
