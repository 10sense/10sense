import type { ParseKeys } from 'i18next'
import type { RouteComponent, RouteRecordRaw } from 'vue-router'
import { framePerPage, withActions } from '@/features/app/composables/pageFrame'
import type { ReportingPageId } from './pages'
import { reportingPaths } from './paths'

type LazyComponent = () => Promise<RouteComponent>

const section = () => import('./components/ReportingSectionNav.vue')

/**
 * A tab and, given a `detail`, the drawer of a row in it: children of the
 * page's route, which has the section's navigation and the frame.
 */
function tabRoutes(
  path: string,
  titleKey: ParseKeys,
  view: LazyComponent,
  detail?: LazyComponent
): RouteRecordRaw[] {
  const components = { default: view }
  const meta = { titleKey }
  const tab: RouteRecordRaw = { path, components, meta }
  if (!detail) return [tab]
  return [
    tab,
    {
      path: `${path}/edit/:id`,
      components: { ...components, detail },
      props: { detail: true },
      meta,
    },
  ]
}

/**
 * A page of tabs whose frame (`ReportingFrame`) stays mounted from tab to tab:
 * the frame is the route, the tabs (at their own paths) its children. `first`
 * is where the page itself goes.
 */
function pageRoutes(
  path: string,
  page: ReportingPageId,
  first: string,
  children: RouteRecordRaw[]
): RouteRecordRaw {
  return {
    path,
    components: {
      section,
      default: framePerPage(() => import('./components/ReportingFrame.vue'), { page }),
    },
    redirect: first,
    children,
  }
}

export const reportingRoutes: RouteRecordRaw[] = [
  { path: reportingPaths.reporting, redirect: reportingPaths.trafficGraph },

  pageRoutes(reportingPaths.traffic, 'traffic', reportingPaths.trafficGraph, [
    ...tabRoutes(
      reportingPaths.trafficGraph,
      'reporting.traffic.document_titles.graph',
      () => import('./views/TrafficGraphView.vue')
    ),
    ...tabRoutes(
      reportingPaths.trafficTopTalkers,
      'reporting.traffic.document_titles.top_talkers',
      () => import('./views/TopTalkersView.vue'),
      () => import('./components/TopTalkerDetail.vue')
    ),
  ]),

  pageRoutes(reportingPaths.health, 'health', reportingPaths.healthGraphs, [
    ...withActions(
      () => import('./components/HealthGraphsActions.vue'),
      tabRoutes(
        reportingPaths.healthGraphs,
        'reporting.health.document_titles.graphs',
        () => import('./views/HealthGraphsView.vue')
      )
    ),
    ...tabRoutes(
      reportingPaths.healthReports,
      'reporting.health.document_titles.reports',
      () => import('./views/HealthReportsView.vue'),
      () => import('./components/HealthReportDetail.vue')
    ),
    ...tabRoutes(
      reportingPaths.healthSettings,
      'reporting.health.document_titles.settings',
      () => import('./views/HealthSettingsView.vue')
    ),
  ]),

  pageRoutes(reportingPaths.insight, 'insight', reportingPaths.insightTotals, [
    ...tabRoutes(
      reportingPaths.insightTotals,
      'reporting.insight.document_titles.totals',
      () => import('./views/InsightTotalsView.vue')
    ),
    ...tabRoutes(
      reportingPaths.insightDetails,
      'reporting.insight.document_titles.details',
      () => import('./views/InsightDetailsView.vue'),
      () => import('./components/FlowDetail.vue')
    ),
    ...tabRoutes(
      reportingPaths.insightExport,
      'reporting.insight.document_titles.export',
      () => import('./views/InsightExportView.vue')
    ),
  ]),

  pageRoutes(reportingPaths.unbound, 'unbound', reportingPaths.unboundOverview, [
    ...withActions(
      () => import('./components/UnboundOverviewActions.vue'),
      tabRoutes(
        reportingPaths.unboundOverview,
        'reporting.unbound.document_titles.overview',
        () => import('./views/UnboundOverviewView.vue')
      )
    ),
    ...tabRoutes(
      reportingPaths.unboundDetails,
      'reporting.unbound.document_titles.details',
      () => import('./views/UnboundDetailsView.vue'),
      () => import('./components/QueryDetail.vue')
    ),
    ...tabRoutes(
      reportingPaths.unboundSettings,
      'reporting.unbound.document_titles.settings',
      () => import('./views/UnboundSettingsView.vue')
    ),
  ]),

  pageRoutes(reportingPaths.netflow, 'netflow', reportingPaths.netflowCapture, [
    ...tabRoutes(
      reportingPaths.netflowCapture,
      'reporting.netflow.document_titles.capture',
      () => import('./views/NetflowCaptureView.vue')
    ),
    ...withActions(
      () => import('./components/NetflowCacheActions.vue'),
      tabRoutes(
        reportingPaths.netflowCache,
        'reporting.netflow.document_titles.cache',
        () => import('./views/NetflowCacheView.vue')
      )
    ),
  ]),
]
