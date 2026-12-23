/** URLs of the Firewall section: /firewall/<page>[/<tab>][/create | /edit/<id>]. */
export const firewallPaths = {
  migration: '/firewall/migration',
  aliases: '/firewall/aliases',
  aliasesList: '/firewall/aliases/list',
  aliasesGeoip: '/firewall/aliases/geoip',
  aliasesActions: '/firewall/aliases/actions',
  categories: '/firewall/categories',
  groups: '/firewall/groups',
  nat: '/firewall/nat',
  natSourceNat: '/firewall/nat/source-nat',
  natDNat: '/firewall/nat/destination-nat',
  natOneToOne: '/firewall/nat/one-to-one',
  natNpt: '/firewall/nat/npt',
  rules: '/firewall/rules',
  /** The rules of one view (`rulesPath`): its drawers are under it. */
  rulesView: '/firewall/rules/:view',
  rulesAll: '/firewall/rules/all-rules',
  shaper: '/firewall/shaper',
  shaperPipes: '/firewall/shaper/pipes',
  shaperQueues: '/firewall/shaper/queues',
  shaperRules: '/firewall/shaper/rules',
  shaperStatus: '/firewall/shaper/status',
  settings: '/firewall/settings',
  settingsFilter: '/firewall/settings/filter',
  settingsNat: '/firewall/settings/nat',
  settingsLogging: '/firewall/settings/logging',
  settingsAliases: '/firewall/settings/aliases',
  schedules: '/firewall/schedules',
  logFiles: '/firewall/log-files',
  logFilesGeneral: '/firewall/log-files/general',
  logFilesLive: '/firewall/log-files/live',
  logFilesOverview: '/firewall/log-files/overview',
  logFilesPlain: '/firewall/log-files/plain',
  diagnosticsAliases: '/firewall/diagnostics/aliases',
  diagnosticsStates: '/firewall/diagnostics/states',
  diagnosticsStatesList: '/firewall/diagnostics/states/list',
  diagnosticsStatesActions: '/firewall/diagnostics/states/actions',
  diagnosticsSessions: '/firewall/diagnostics/sessions',
  diagnosticsStatistics: '/firewall/diagnostics/statistics',
} as const

/** The rules of a view: `all-rules`, `floating-rules`, or an interface's or group's key. */
export const rulesPath = (view: string) => `${firewallPaths.rules}/${encodeURIComponent(view)}`

/** The drawer of a new record of a list. */
export const createPath = (list: string) => `${list}/create`
/** The drawer of a record of a list. */
export const editPath = (list: string, id: string) => `${list}/edit/${id}`

/** The time ranges of a schedule (`:schedule` in a route): their drawers are under it. */
export const scheduleRangesPath = (schedule: string) =>
  `${firewallPaths.schedules}/${schedule}/ranges`

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
/**
 * The drawer of the rule a pf label names, in Rules: a rule made here is
 * labelled by its UUID. The firewall's own rules have no page: null.
 */
export const ruleEditPath = (label: string) =>
  UUID.test(label) ? editPath(firewallPaths.rulesAll, label) : null
/** The drawer of a session (`sessionId`): its rule's opens over it, and closes back to it. */
export const sessionPath = (session: string) =>
  editPath(firewallPaths.diagnosticsSessions, encodeURIComponent(session))
export const sessionRulePath = (session: string, rule: string) =>
  `${sessionPath(session)}/rule/${rule}`
/** A tab of the migration assistant: one kind of legacy rules (`MigrationKind`). */
export const migrationPath = (kind: string) => `${firewallPaths.migration}/${kind}`
/** A tab of Statistics: one section of pf's (`StatisticsSection`). */
export const statisticsPath = (section: string) =>
  `${firewallPaths.diagnosticsStatistics}/${section}`
