import type { ParseKeys } from 'i18next'
import { reportingPaths } from './paths'

interface ReportingPageDef {
  /** The page's heading, the same on each of its tabs. */
  titleKey: ParseKeys
  /** Accessible name of the tab bar. */
  viewsKey: ParseKeys
  tabs: { labelKey: ParseKeys; to: string }[]
}

/** The pages of the section and their tabs. */
export const reportingPages = {
  traffic: {
    titleKey: 'reporting.traffic.title',
    viewsKey: 'reporting.traffic.views',
    tabs: [
      { labelKey: 'reporting.traffic.tabs.graph', to: reportingPaths.trafficGraph },
      { labelKey: 'reporting.traffic.tabs.top_talkers', to: reportingPaths.trafficTopTalkers },
    ],
  },
  health: {
    titleKey: 'reporting.health.title',
    viewsKey: 'reporting.health.views',
    tabs: [
      { labelKey: 'reporting.health.tabs.graphs', to: reportingPaths.healthGraphs },
      { labelKey: 'reporting.health.tabs.reports', to: reportingPaths.healthReports },
      { labelKey: 'reporting.health.tabs.settings', to: reportingPaths.healthSettings },
    ],
  },
  insight: {
    titleKey: 'reporting.insight.title',
    viewsKey: 'reporting.insight.views',
    tabs: [
      { labelKey: 'reporting.insight.tabs.totals', to: reportingPaths.insightTotals },
      { labelKey: 'reporting.insight.tabs.details', to: reportingPaths.insightDetails },
      { labelKey: 'reporting.insight.tabs.export', to: reportingPaths.insightExport },
    ],
  },
  unbound: {
    titleKey: 'reporting.unbound.title',
    viewsKey: 'reporting.unbound.views',
    tabs: [
      { labelKey: 'reporting.unbound.tabs.overview', to: reportingPaths.unboundOverview },
      { labelKey: 'reporting.unbound.tabs.details', to: reportingPaths.unboundDetails },
      { labelKey: 'reporting.unbound.tabs.settings', to: reportingPaths.unboundSettings },
    ],
  },
  netflow: {
    titleKey: 'reporting.netflow.title',
    viewsKey: 'reporting.netflow.views',
    tabs: [
      { labelKey: 'reporting.netflow.tabs.capture', to: reportingPaths.netflowCapture },
      { labelKey: 'reporting.netflow.tabs.cache', to: reportingPaths.netflowCache },
    ],
  },
} satisfies Record<string, ReportingPageDef>

export type ReportingPageId = keyof typeof reportingPages
