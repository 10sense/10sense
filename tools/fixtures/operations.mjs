/**
 * The allow-list: every request the capture script may send, and nothing else.
 *
 * Left out on purpose:
 * - trust/ca/search, trust/ca/get/{uuid}, trust/cert/search, trust/cert/get/{uuid}: the models
 *   return the private key in `prv` and `prv_payload`. `trust/{ca,cert}/get` without a uuid (the
 *   template of a new record, no key) is captured instead.
 * - core/firmware/info: runs `pkg update`, which refreshes the package catalogue on the firewall.
 * - core/firmware/running: touches the firmware lock file and takes the lock.
 * - auth/user/new_otp_seed: its only content is a secret.
 */

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
const PARAMS = {
  uuid: UUID,
  // A system default has the md5 of its name instead of a uuid.
  tunable: /^([0-9a-f]{32}|[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12})$/,
  caref: /^[0-9a-f]{13}$/,
  privilege: /^[A-Za-z0-9][A-Za-z0-9_.-]*$/,
  backup: /^config-[0-9.]+\.xml$/,
  backup1: /^config-[0-9.]+\.xml$/,
  backup2: /^config-[0-9.]+\.xml$/,
  // No `+`: the firewall strips it, so `libc++` would be `libc`, another package.
  package: /^[A-Za-z0-9][A-Za-z0-9_.-]*$/,
}

export const isUuid = (value) => UUID.test(value)

const rows = (answers, path) => {
  const found = answers.get(path)?.rows
  return Array.isArray(found) ? found : []
}
const firstUuid = (path) => (answers) => ({ uuid: rows(answers, path)[0]?.uuid })

/** An authority with a revocation list says more than one without. */
const caref = (answers) => {
  const lists = rows(answers, 'trust/crl/search')
  const row = lists.find((r) => r.crl_descr) ?? lists[0]
  return { caref: row?.refid ?? rows(answers, 'trust/ca/ca_list')[0]?.caref }
}
const backups = (answers) => answers.get('core/backup/backups/this')?.items ?? []

/** A package the last update check listed; `opnsense` itself is always installed. */
const packageName = (answers, options) => ({
  package:
    options.package ??
    Object.keys(answers.get('core/firmware/status')?.all_packages ?? {}).find((name) =>
      matches('package', name)
    ) ??
    'opnsense',
})

const HA_TIMEOUT = 180_000

/**
 * In request order: a `resolve` reads the answers before it. `{param}` segments are checked
 * against PARAMS.
 */
export const OPERATIONS = [
  { path: 'core/tunables/search_item' },
  {
    path: 'core/tunables/get_item/{tunable}',
    resolve: (answers) => {
      const found = rows(answers, 'core/tunables/search_item')
      return { tunable: (found.find((r) => isUuid(r.uuid)) ?? found[0])?.uuid }
    },
  },
  { path: 'syslog/settings/get' },
  { path: 'syslog/settings/search_destinations' },
  {
    path: 'syslog/settings/get_destination/{uuid}',
    resolve: firstUuid('syslog/settings/search_destinations'),
  },
  { path: 'syslog/service/stats', method: 'POST', body: {} },
  { path: 'core/hasync/get' },
  { path: 'core/hasync_status/version', timeout: HA_TIMEOUT },
  { path: 'core/hasync_status/services', timeout: HA_TIMEOUT },
  { path: 'auth/user/search' },
  { path: 'auth/user/get/{uuid}', resolve: firstUuid('auth/user/search') },
  { path: 'auth/user/search_api_key' },
  { path: 'auth/group/search' },
  { path: 'auth/group/get/{uuid}', resolve: firstUuid('auth/group/search') },
  { path: 'auth/priv/search' },
  {
    path: 'auth/priv/get_item/{privilege}',
    resolve: (answers) => {
      const found = rows(answers, 'auth/priv/search')
      return { privilege: (found.find((r) => r.users?.length) ?? found[0])?.id }
    },
  },
  { path: 'trust/ca/get' },
  { path: 'trust/ca/ca_list' },
  { path: 'trust/crl/search' },
  { path: 'trust/ca/ca_info/{caref}', resolve: caref },
  { path: 'trust/ca/raw_dump/{uuid}', resolve: (_, options) => ({ uuid: options.caUuid }) },
  { path: 'trust/cert/get' },
  { path: 'trust/cert/ca_list' },
  { path: 'trust/cert/ca_info/{caref}', resolve: caref },
  { path: 'trust/cert/raw_dump/{uuid}', resolve: (_, options) => ({ uuid: options.certUuid }) },
  { path: 'trust/crl/get/{caref}', resolve: caref },
  { path: 'trust/crl/raw_dump/{caref}', resolve: caref },
  { path: 'trust/crl/get_ocsp_info_data/{caref}', resolve: caref },
  { path: 'trust/settings/get' },
  // GET only: a POST runs an update check.
  { path: 'core/firmware/status' },
  { path: 'core/firmware/upgradestatus' },
  { path: 'core/firmware/get_options' },
  { path: 'core/firmware/get' },
  { path: 'core/firmware/details/{package}', method: 'POST', body: {}, resolve: packageName },
  { path: 'core/firmware/license/{package}', method: 'POST', body: {}, resolve: packageName },
  { path: 'core/backup/backups/this' },
  {
    path: 'core/backup/diff/this/{backup1}/{backup2}',
    // Newest first, and upstream runs `diff backup2 backup1`: additions are in the newest.
    resolve: (answers) => ({ backup1: backups(answers)[0]?.id, backup2: backups(answers)[1]?.id }),
  },
  {
    path: 'core/backup/download/this/{backup}',
    // The whole configuration, secrets included.
    headersOnly: true,
    resolve: (answers) => ({ backup: backups(answers)[0]?.id }),
  },
  { path: 'core/snapshots/is_supported' },
  { path: 'core/snapshots/search' },
  { path: 'core/snapshots/get/{uuid}', resolve: firstUuid('core/snapshots/search') },
  { path: 'cron/settings/search_jobs' },
  { path: 'cron/settings/get_job/{uuid}', resolve: firstUuid('cron/settings/search_jobs') },
  { path: 'diagnostics/activity/get_activity' },
  { path: 'diagnostics/system/memory' },
].map((op) => ({ method: 'GET', ...op }))

const paramName = (segment) => /^\{(\w+)\}$/.exec(segment)?.[1]

/** Throws unless this exact method and path (below /api/) is an allowed operation. */
export function assertAllowed(method, path) {
  const segments = path.split('/')
  const allowed = OPERATIONS.some((op) => {
    const pattern = op.path.split('/')
    return (
      op.method === method &&
      pattern.length === segments.length &&
      pattern.every((segment, i) => {
        const name = paramName(segment)
        return name ? matches(name, segments[i]) : segment === segments[i]
      })
    )
  })
  if (!allowed) throw new Error(`Refused, not on the allow-list: ${method} ${path}`)
}

// Not a bare regex test: `$` would let a trailing newline through.
const matches = (name, value) => PARAMS[name].exec(value)?.[0] === value

/** The path with its parameters filled in, or null when one is missing or malformed. */
export function resolvePath(op, answers, options) {
  const params = op.resolve?.(answers, options) ?? {}
  const segments = op.path.split('/').map((segment) => {
    const name = paramName(segment)
    if (!name) return segment
    const value = params[name]
    return typeof value === 'string' && matches(name, value) ? value : null
  })
  return segments.includes(null) ? null : segments.join('/')
}

export const operationFile = (op) =>
  `${op.path
    .split('/')
    .filter((segment) => !paramName(segment))
    .join('-')}.json`
