/** A page of the app under test. */
export interface AppRoute {
  path: string
  /** What kind of surface it stands for. */
  kind: 'list' | 'paged' | 'settings' | 'polled' | 'drawer'
}

/** Where the app is warmed up, and what the shell's own requests are taken from. */
export const SHELL_ROUTE = '/power'

/** The spike's routes: one per kind of loading surface. */
export const ROUTES: AppRoute[] = [
  { path: '/routing/routes/static', kind: 'list' },
  { path: '/firewall/diagnostics/states/list', kind: 'paged' },
  { path: '/services/unbound/settings', kind: 'settings' },
  { path: '/reporting/traffic/graph', kind: 'polled' },
  { path: '/services/unbound/overrides/create', kind: 'drawer' },
]

/** A route's name in a file name. */
export const slug = (path: string) => path.replace(/^\//, '').replaceAll('/', '_') || 'root'
