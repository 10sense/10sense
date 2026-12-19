import type { ParseKeys } from 'i18next'
import type { SourceDecl } from '@/features/app/reconfigure/registry'
import { firewallPaths } from './paths'

interface FirewallPageDef {
  /** The page's heading, the same on each of its tabs. */
  titleKey: ParseKeys
  /** Accessible name of the tab bar. */
  viewsKey: ParseKeys
  /** What a page applies: see `SourceDecl`. A page without any applies on save. */
  sources?: SourceDecl[]
  tabs: { labelKey: ParseKeys; to: string }[]
}

/** The Firewall pages and their tabs, after upstream's Firewall menu. */
export const firewallPages = {
  // Upstream's Firewall › Settings: three legacy pages, none with an API.
  settings: {
    titleKey: 'firewall.settings.title',
    viewsKey: 'firewall.settings.views',
    tabs: [
      { labelKey: 'firewall.settings.tabs.schedules', to: firewallPaths.settingsSchedules },
      { labelKey: 'firewall.settings.tabs.normalization', to: firewallPaths.settingsNormalization },
      { labelKey: 'firewall.settings.tabs.advanced', to: firewallPaths.settingsAdvanced },
    ],
  },
} as const satisfies Record<string, FirewallPageDef>

export type FirewallPageId = keyof typeof firewallPages
