import type { ParseKeys } from 'i18next'
import { firewallPages } from '@/features/firewall/pages'
import { overviewPage, tabbedPages } from '@/features/interfaces/pages'
import { routingPages } from '@/features/routing/pages'
import { servicePages } from '@/features/services/pages'
import { settingsPages } from '@/features/settings/pages'
import { vpnPages } from '@/features/vpn/pages'
import type { Source, SourceId } from '@/features/app/stores/reconfigureStore'

/** A page of a section, e.g. `services/unbound`: page ids repeat across sections. */
export type PageKey = `${string}/${string}`

export const pageKey = (section: string, page: string): PageKey => `${section}/${page}`

/** What a page definition says that the registry needs. */
interface PageDef {
  titleKey: ParseKeys
  sources?: readonly Source[]
  tabs: { to: string }[]
  /** Where a page without tabs is. */
  to?: string
}

export interface PageEntry {
  key: PageKey
  titleKey: ParseKeys
  /** Where the page is: its first tab. */
  to: string
  sources: readonly Source[]
}

export interface SourceEntry {
  source: Source
  /** The pages that declare it, in the order of the sections below. */
  pages: PageKey[]
}

/** The sections whose pages declare sources. */
const sectionPages: Record<string, Record<string, PageDef>> = {
  services: servicePages,
  routing: routingPages,
  interfaces: { overview: overviewPage, ...tabbedPages },
  settings: settingsPages,
  vpn: vpnPages,
  firewall: firewallPages,
}

/** The pages that declare sources, by key. */
export const pages: Record<PageKey, PageEntry> = {}
/** Every source, by id, with the pages it is on. */
export const sources: Record<SourceId, SourceEntry> = {}

for (const [section, defs] of Object.entries(sectionPages)) {
  for (const [page, def] of Object.entries(defs)) {
    if (!def.sources?.length) continue
    const to = def.tabs[0]?.to ?? def.to
    if (!to) throw new Error(`${section}/${page}: a page without tabs says where it is`)
    const key = pageKey(section, page)
    pages[key] = { key, titleKey: def.titleKey, to, sources: def.sources }
    for (const source of def.sources) {
      const entry = (sources[source.id] ??= { source, pages: [] })
      if (entry.source !== source) throw new Error(`${key}: another source is ${source.id} too`)
      entry.pages.push(key)
    }
  }
}
