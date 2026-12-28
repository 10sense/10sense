import type { ParseKeys } from 'i18next'
import type { Source } from '@/features/app/stores/reconfigureStore'
import { statisticsSections } from './diagnostics/statistics'
import { migrationKinds } from './migration/migration'
import { firewallPaths, migrationPath, statisticsPath } from './paths'
import { aliasesSource } from './aliases/sources'
import { groupsSource } from './groups/sources'
import {
  dNatSource,
  filterRulesSource,
  nptSource,
  oneToOneSource,
  sourceNatSource,
} from './ruleList/sources'
import { shaperSource } from './shaper/sources'

export interface FirewallPageDef {
  /** The page's heading, the same on each of its tabs. */
  titleKey: ParseKeys
  /** Accessible name of the tab bar. */
  viewsKey?: ParseKeys
  /** What a page applies: see `Source`. A page without any applies on save. */
  sources?: readonly Source[]
  tabs: { labelKey: ParseKeys; to: string }[]
  /** Where a page without tabs is. */
  to?: string
}

/** The Firewall pages and their tabs, after upstream's Firewall menu. Pages without tabs have an empty list. */
export const firewallPages = {
  // Upstream shows it, and its tabs, only while legacy rules are left: here
  // the menu item only, the tabs say when none are.
  migration: {
    titleKey: 'firewall.migration.title',
    viewsKey: 'firewall.migration.views',
    tabs: migrationKinds.map((kind) => ({
      labelKey: `firewall.migration.tabs.${kind}` as const,
      to: migrationPath(kind),
    })),
  },
  aliases: {
    titleKey: 'firewall.aliases.title',
    viewsKey: 'firewall.aliases.views',
    sources: [aliasesSource],
    tabs: [
      { labelKey: 'firewall.aliases.tabs.aliases', to: firewallPaths.aliasesList },
      { labelKey: 'firewall.aliases.tabs.geoip', to: firewallPaths.aliasesGeoip },
      { labelKey: 'firewall.aliases.tabs.actions', to: firewallPaths.aliasesActions },
    ],
  },
  categories: {
    titleKey: 'firewall.categories.title',
    tabs: [],
    to: firewallPaths.categories,
  },
  groups: {
    titleKey: 'firewall.groups.title',
    sources: [groupsSource],
    tabs: [],
    to: firewallPaths.groups,
  },
  // Upstream's Firewall › NAT.
  nat: {
    titleKey: 'firewall.nat.title',
    viewsKey: 'firewall.nat.views',
    sources: [sourceNatSource, dNatSource, oneToOneSource, nptSource],
    tabs: [
      { labelKey: 'firewall.nat.tabs.source_nat', to: firewallPaths.natSourceNat },
      { labelKey: 'firewall.nat.tabs.d_nat', to: firewallPaths.natDNat },
      { labelKey: 'firewall.nat.tabs.one_to_one', to: firewallPaths.natOneToOne },
      { labelKey: 'firewall.nat.tabs.npt', to: firewallPaths.natNpt },
    ],
  },
  // Upstream's Firewall › Rules: one page, its interfaces a selector in it.
  rules: {
    titleKey: 'firewall.rules.title',
    sources: [filterRulesSource],
    tabs: [],
    to: firewallPaths.rules,
  },
  // Upstream's Firewall › Shaper: pipes, queues and rules, one apply.
  shaper: {
    titleKey: 'firewall.shaper.title',
    viewsKey: 'firewall.shaper.views',
    sources: [shaperSource],
    tabs: [
      { labelKey: 'firewall.shaper.tabs.pipes', to: firewallPaths.shaperPipes },
      { labelKey: 'firewall.shaper.tabs.queues', to: firewallPaths.shaperQueues },
      { labelKey: 'firewall.shaper.tabs.rules', to: firewallPaths.shaperRules },
      { labelKey: 'firewall.shaper.tabs.status', to: firewallPaths.shaperStatus },
    ],
  },
  // Upstream's Firewall › Log Files: the firewall's log files, and charts of the filter log.
  logFiles: {
    titleKey: 'firewall.log_files.title',
    viewsKey: 'firewall.log_files.views',
    tabs: [
      { labelKey: 'firewall.log_files.tabs.general', to: firewallPaths.logFilesGeneral },
      { labelKey: 'firewall.log_files.tabs.live', to: firewallPaths.logFilesLive },
      { labelKey: 'firewall.log_files.tabs.overview', to: firewallPaths.logFilesOverview },
      { labelKey: 'firewall.log_files.tabs.plain', to: firewallPaths.logFilesPlain },
    ],
  },
  // Upstream's Firewall › Settings from OPNsense 27.1, a tab each of its own.
  settings: {
    titleKey: 'firewall.settings.title',
    viewsKey: 'firewall.settings.views',
    tabs: [
      { labelKey: 'firewall.settings.tabs.filter', to: firewallPaths.settingsFilter },
      { labelKey: 'firewall.settings.tabs.nat', to: firewallPaths.settingsNat },
      { labelKey: 'firewall.settings.tabs.logging', to: firewallPaths.settingsLogging },
      { labelKey: 'firewall.settings.tabs.aliases', to: firewallPaths.settingsAliases },
    ],
  },
  schedules: {
    titleKey: 'firewall.schedules.title',
    tabs: [],
    to: firewallPaths.schedules,
  },
  diagnosticsAliases: {
    titleKey: 'firewall.diagnostics.aliases.title',
    tabs: [],
    to: firewallPaths.diagnosticsAliases,
  },
  // Upstream's Diagnostics › States: the states, and resets of pf's tables.
  diagnosticsStates: {
    titleKey: 'firewall.diagnostics.states.title',
    viewsKey: 'firewall.diagnostics.states.views',
    tabs: [
      {
        labelKey: 'firewall.diagnostics.states.tabs.states',
        to: firewallPaths.diagnosticsStatesList,
      },
      {
        labelKey: 'firewall.diagnostics.states.tabs.actions',
        to: firewallPaths.diagnosticsStatesActions,
      },
    ],
  },
  // Upstream's Diagnostics › Sessions: pftop's view of the states. A
  // session's rule can be edited here, so the rules' apply is here too.
  diagnosticsSessions: {
    titleKey: 'firewall.diagnostics.sessions.title',
    sources: [filterRulesSource],
    tabs: [],
    to: firewallPaths.diagnosticsSessions,
  },
  // Upstream's Diagnostics › Statistics: pf's statistics, a section a tab.
  diagnosticsStatistics: {
    titleKey: 'firewall.diagnostics.statistics.title',
    viewsKey: 'firewall.diagnostics.statistics.views',
    tabs: statisticsSections.map((section) => ({
      labelKey: `firewall.diagnostics.statistics.tabs.${section}` as const,
      to: statisticsPath(section),
    })),
  },
} as const satisfies Record<string, FirewallPageDef>

export type FirewallPageId = keyof typeof firewallPages
