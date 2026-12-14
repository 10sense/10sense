/** URLs of the Reporting section: /reporting/<page>/<tab>[/edit/<id>]. */
export const reportingPaths = {
  reporting: '/reporting',
  traffic: '/reporting/traffic',
  trafficGraph: '/reporting/traffic/graph',
  trafficTopTalkers: '/reporting/traffic/top-talkers',
  health: '/reporting/health',
  healthGraphs: '/reporting/health/graphs',
  healthReports: '/reporting/health/reports',
  healthSettings: '/reporting/health/settings',
  insight: '/reporting/insight',
  insightTotals: '/reporting/insight/totals',
  insightDetails: '/reporting/insight/details',
  insightExport: '/reporting/insight/export',
  unbound: '/reporting/unbound',
  unboundOverview: '/reporting/unbound/overview',
  unboundDetails: '/reporting/unbound/details',
  unboundSettings: '/reporting/unbound/settings',
  netflow: '/reporting/netflow',
  netflowCapture: '/reporting/netflow/capture',
  netflowCache: '/reporting/netflow/cache',
} as const

/** URL of a row's drawer over its list. */
export const detailPath = (list: string, id: string) => `${list}/edit/${encodeURIComponent(id)}`
