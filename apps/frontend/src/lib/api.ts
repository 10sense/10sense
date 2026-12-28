import axios, {
  AxiosError,
  isAxiosError,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios'
import type { paths } from '@shared/api/generated/opnsense'
import { useInstanceStore } from '@/store/instanceStore'
import { useSessionStore } from '@/store/sessionStore'
import { isNotFound } from './apiErrors'
import { isRead, handleOutages } from './apiOutage'
import { bus } from './bus'
import { multiMode, pluginMode } from './mode'

// The os-10sense plugin is not in the spec, which covers the core API only.
type PluginGetPath =
  | '/tensense/session/get'
  | '/tensense/settings/get'
  | '/tensense/crash_reporter/get'
  | '/tensense/backup/areas'
  | '/tensense/auth_servers/search'
  | '/tensense/auth_servers/options'
  | '/tensense/auth_servers/get/{id}'
  | '/tensense/auth_tester/servers'
  | '/tensense/ntp_servers/search'
  | '/tensense/ntp_servers/get/{host}'
  | '/tensense/ppps/search'
  | '/tensense/ppps/service_providers'
  | '/tensense/ppps/get'
  | '/tensense/ppps/get/{id}'
  | '/tensense/ppps/get_modem'
  | '/tensense/ppps/get_modem/{id}'
  | '/tensense/wireless/devices'
  | '/tensense/wireless/status/{device}'
type PluginPostPath =
  | '/tensense/account/password'
  | '/tensense/settings/set'
  | '/tensense/settings/validate'
  | '/tensense/settings/reconfigure'
  | '/tensense/crash_reporter/submit'
  | '/tensense/crash_reporter/dismiss'
  | '/tensense/backup/restore'
  | '/tensense/backup/download'
  | '/tensense/auth_servers/add'
  | '/tensense/auth_servers/set/{id}'
  | '/tensense/auth_servers/del/{id}'
  | '/tensense/auth_servers/validate'
  | '/tensense/auth_servers/validate/{id}'
  | '/tensense/auth_tester/test'
  | '/tensense/ntp_servers/add'
  | '/tensense/ntp_servers/set/{host}'
  | '/tensense/ntp_servers/del/{host}'
  | '/tensense/ntp_servers/validate'
  | '/tensense/ntp_servers/validate/{host}'
  | '/tensense/ppps/add'
  | '/tensense/ppps/set/{id}'
  | '/tensense/ppps/del/{id}'
  | '/tensense/ppps/validate'
  | '/tensense/ppps/validate/{id}'
  | '/tensense/ppps/add_modem'
  | '/tensense/ppps/set_modem/{id}'
  | '/tensense/ppps/validate_modem'
  | '/tensense/ppps/validate_modem/{id}'
  | '/tensense/wireless/rescan/{device}'
  // Checks a record as set_*/add_* of the target controller would, saving nothing.
  | '/tensense/model/validate/{module}/{controller}/{path}'
  | '/tensense/model/validate/{module}/{controller}/{path}/{uuid}'

// Core endpoints newer than the spec's tag. They answer 404 on older firewalls,
// so their callers must treat a 404 as "unknown".
type NewerGetPath =
  // opnsense/core 53c787da55 (after 26.7.11)
  '/routes/routes/ecmp_enabled'

/** Paths that accept GET. */
export type GetPath =
  | PluginGetPath
  | NewerGetPath
  | {
      [P in keyof paths]: paths[P] extends { get: object } ? P : never
    }[keyof paths]

/** Paths that accept POST. */
export type PostPath =
  | PluginPostPath
  | {
      [P in keyof paths]: paths[P] extends { post: object } ? P : never
    }[keyof paths]

/** Values for the `{name}` placeholders of a spec path. */
export type PathParams = Record<string, string>

export interface RequestOptions {
  /** Overrides the default request timeout (ms) for slow actions. */
  timeout?: number
  /**
   * For a POST that fails on the way to the firewall (see ./apiOutage): true
   * waits through the outage and sends it again, as every read does. Set it on
   * a POST that only reads or checks, never on one that changes something (or
   * list it in `READS`). false is for a caller that handles no answer itself:
   * the request is always sent, and its failure starts no outage.
   */
  retry?: boolean
  /** Cancels the request. */
  signal?: AbortSignal
  /**
   * A 404 is this caller's answer, not a missing os-10sense plugin: the
   * request raises no `plugin:missing` (see the interceptor below). Set for
   * the paths in `OPTIONAL`.
   */
  optional?: boolean
}

/** A GET always waits through an outage: it has no say in that. */
export type ReadOptions = Omit<RequestOptions, 'retry'>

declare module 'axios' {
  interface AxiosRequestConfig {
    /** See `RequestOptions.optional`. */
    optional?: boolean
  }
}

// Authentication is the API key, added outside the browser: by the dev proxy
// (vite.common.ts), or in multi-admin mode by its backend (apps/multiadmin).
// In plugin mode it is the login session's cookie, which the browser sends.
const SESSION_PATH: PluginGetPath = '/tensense/session/get'

/**
 * A timeout fails with ETIMEDOUT, not with the ECONNABORTED that axios also
 * gives a request the browser aborted (a page that is left): only the first
 * tells of the firewall (see `transportFailure`).
 */
const transitional = { clarifyTimeoutError: true }

const http = axios.create({ baseURL: '/api', timeout: 15000, transitional })

/**
 * The timeout (ms) of a request that applies changes, or starts, stops or
 * restarts a service: the firewall answers only when that is done.
 */
export const RECONFIGURE_TIMEOUT = 120_000

const INSTANCE_HEADER = 'X-Instance-Id'

// Multi-admin: every request names the firewall it is for. One that is sent
// again (see ./apiOutage) keeps the one it was for.
http.interceptors.request.use((config) => {
  if (multiMode) {
    const id = useInstanceStore().currentId
    if (id) config.headers.set(INSTANCE_HEADER, id, false)
  }
  return config
})

// Plugin mode: the firewall refuses a POST, PUT or DELETE without the session's
// CSRF token in this header (ApiControllerBase::beforeExecuteRoute).
if (pluginMode) {
  http.interceptors.request.use(async (config) => {
    if (!isRead(config.method)) {
      const session = useSessionStore()
      await session.ensure({ wait: config.retry === true })
      if (session.csrf) config.headers.set('X-CSRFToken', session.csrf)
    }
    return config
  })
}

/**
 * Plugin mode: a session request's JSON comes HTML-escaped, keys and values
 * alike (htmlspecialchars with ENT_NOQUOTES over the encoded text, in
 * OPNsense\Mvc\Response::send). One pass, so `&amp;lt;` becomes `&lt;`, as sent.
 */
const ENTITIES: Record<string, string> = { '&lt;': '<', '&gt;': '>', '&amp;': '&' }
const unescapeText = (text: string) => text.replace(/&(?:lt|gt|amp);/g, (e) => ENTITIES[e]!)

export function unescapeJson(value: unknown): unknown {
  if (typeof value === 'string') return unescapeText(value)
  if (Array.isArray(value)) return value.map(unescapeJson)
  if (value !== null && typeof value === 'object' && value.constructor === Object) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [unescapeText(key), unescapeJson(item)])
    )
  }
  return value
}

const isJson = (response: AxiosResponse) =>
  String(response.headers['content-type'] ?? '').startsWith('application/json')
const isHtml = (response: AxiosResponse) =>
  String(response.headers['content-type'] ?? '').startsWith('text/html')

/** The response as an error with another status, for the callers' usual checks. */
function refusal(response: AxiosResponse, status: 401 | 403): AxiosError {
  const refused = { ...response, status, data: {} }
  return new AxiosError(
    'Refused',
    AxiosError.ERR_BAD_RESPONSE,
    response.config,
    response.request,
    refused
  )
}

if (pluginMode) {
  http.interceptors.response.use(async (response) => {
    // A request without a session, or without the privilege, is redirected to
    // the login page (/?url=/api/...), which the browser follows: what arrives
    // is that page with a 200. The session endpoint tells the two apart.
    if (isHtml(response)) {
      // Asking about the session in the session's own request would wait for itself.
      if (response.config.url === SESSION_PATH) throw refusal(response, 403)
      const status = await useSessionStore()
        .refresh({ wait: true })
        .catch(() => 'unknown')
      if (status === 'signedOut') {
        bus.emit('session:lost')
        throw refusal(response, 401)
      }
      throw refusal(response, 403)
    }
    // String answers (downloads, streams) are left as they come: the firewall
    // escapes some and not others.
    if (isJson(response)) response.data = unescapeJson(response.data)
    return response
  })

  // A 403 to a POST is a CSRF token that does not match (a missing privilege is
  // the redirect above, which keeps its HTML content type): the session may have been replaced since the token was
  // read, e.g. by logging in again in another tab. Fetch it again, retry once.
  http.interceptors.response.use(undefined, async (error: unknown) => {
    const config = isAxiosError(error)
      ? (error.config as (InternalAxiosRequestConfig & { csrfRetried?: boolean }) | undefined)
      : undefined
    if (
      !isAxiosError(error) ||
      error.response?.status !== 403 ||
      isHtml(error.response) ||
      !config ||
      isRead(config.method) ||
      config.csrfRetried
    ) {
      return Promise.reject(error)
    }
    config.csrfRetried = true
    const status = await useSessionStore().refresh()
    if (status === 'signedOut') {
      bus.emit('session:lost')
      return Promise.reject(error)
    }
    return http.request(config)
  })

  // The plugin's own session endpoints (tensense/account) answer a lost session
  // with a 401 instead of core's redirect. A read's 401 is left alone: the
  // session endpoint's is what `refresh` itself reads.
  http.interceptors.response.use(undefined, async (error: unknown) => {
    if (
      isAxiosError(error) &&
      error.response?.status === 401 &&
      // Core's redirect, read above, has said so already.
      !isHtml(error.response) &&
      !isRead(error.config?.method) &&
      (await useSessionStore()
        .refresh()
        .catch(() => 'unknown')) === 'signedOut'
    ) {
      bus.emit('session:lost')
    }
    return Promise.reject(error)
  })
}

/** The backend's codes for "the selected instance can't be used". */
const LOST_INSTANCE = ['instance_required', 'instance_not_found', 'instance_disabled']

// 401: the key is not accepted. A 403 (missing privilege) is left to the caller.
// In plugin mode a lost session leads to the login page instead (see above).
http.interceptors.response.use(undefined, (error: unknown) => {
  if (isAxiosError(error)) {
    if (error.response?.status === 401 && !pluginMode) bus.emit('api:unauthorized')
    const code = (error.response?.data as { code?: unknown } | undefined)?.code
    if (typeof code === 'string' && LOST_INSTANCE.includes(code)) bus.emit('instance:lost')
  }
  return Promise.reject(error)
})

/**
 * A plugin endpoint that answers 404: os-10sense is not installed, or too old
 * for it. The app shell covers the app until the user reloads
 * (PluginMissingOverlay); the request still fails, for its caller's usual
 * handling.
 */
http.interceptors.response.use(undefined, (error: unknown) => {
  if (isAxiosError(error) && isNotFound(error)) {
    const { url, optional } = error.config ?? {}
    if (url?.startsWith('/tensense/') && !optional) bus.emit('plugin:missing')
  }
  return Promise.reject(error)
})

// The check whether the firewall answers has a client without interceptors. It
// asks for the answer as a stream, which the fetch adapter hands over as soon as
// the status is in: the firewall has answered then, however long the link takes
// to deliver the rest (a link busy with a large answer would otherwise make the
// check time out).
const PROBE_PATH: GetPath = '/diagnostics/system/system_time'
const { baseURL, timeout, adapter } = http.defaults
const probeHttp = axios.create({
  baseURL,
  timeout,
  // A client that was given an adapter of its own keeps it: the specs' network.
  adapter: typeof adapter === 'function' ? adapter : 'fetch',
  responseType: 'stream',
  transitional,
})

// Reads wait through an outage of the firewall's API, which the app shell shows.
// Below every interceptor of `http`: one added after this would run twice for a
// read that is sent again.
const outages = handleOutages(http, {
  probe: ({ headers }, timeout, signal) => {
    const instance = headers.get(INSTANCE_HEADER)
    return probeHttp.get(PROBE_PATH, {
      headers: instance ? { [INSTANCE_HEADER]: instance } : {},
      timeout,
      signal,
    })
  },
  sameFirewall: (a, b) => a.headers.get(INSTANCE_HEADER) === b.headers.get(INSTANCE_HEADER),
})

/** During an outage: checks now whether the firewall answers again. */
export const recheck = () => outages.retryNow()

/**
 * One segment of a path. The firewall does not decode the path (upstream bug),
 * so the characters that a path may hold as they are stay so: `a%40b.com` would
 * be another user than `a@b.com`. The others stay encoded, to keep a value from
 * adding a segment or a query; the firewall does not understand them, nor a
 * literal `%`.
 */
const pathSegment = (value: string) =>
  encodeURIComponent(value).replace(/%(?:3A|40|2B|3D|2C)/g, decodeURIComponent)

/** Fills `{name}` placeholders, so `/x/get/{uuid}` becomes `/x/get/<uuid>`. */
export function fillPath(path: string, params: PathParams = {}): string {
  return path.replace(/\{(\w+)\}/g, (_, name: string) => {
    const value = params[name]
    if (value === undefined) throw new Error(`Missing path parameter "${name}" for ${path}`)
    return pathSegment(value)
  })
}

/** Returns `unknown` on purpose: stores validate responses at this boundary. */
export async function getJson(
  path: GetPath,
  params?: PathParams,
  /** Query string parameters. */
  query?: Record<string, string>,
  options?: ReadOptions
): Promise<unknown> {
  const optional = options?.optional ?? OPTIONAL.has(path)
  const response = await http.get<unknown>(fillPath(path, params), {
    ...options,
    optional,
    params: query,
  })
  return response.data
}

/**
 * The data of each complete event in a piece of a server-sent event stream,
 * and the rest, which the next piece completes. An event ends at a blank
 * line; its `data:` lines are joined by line breaks.
 */
export function parseEvents(buffer: string): { events: string[]; rest: string } {
  const blocks = buffer.replace(/\r\n?/g, '\n').split('\n\n')
  const rest = blocks.pop() ?? ''
  const events = blocks.flatMap((block) => {
    const data = block
      .split('\n')
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).replace(/^ /, ''))
    return data.length > 0 ? [data.join('\n')] : []
  })
  return { events, rest }
}

/**
 * Reads a server-sent event stream (upstream's `configdStream`, e.g. the CPU
 * usage), passing each event's data to `onData` until `signal` aborts or the
 * firewall ends it. Through `http`, so it is authenticated and refused as any
 * other request, and opened after an outage like every read; with no timeout,
 * which would end it. One that breaks off is its caller's to open again.
 *
 * To a session the firewall sends each line HTML-escaped, as it does JSON.
 */
export async function streamEvents(
  path: GetPath,
  onData: (data: string) => void,
  signal: AbortSignal,
  params?: PathParams,
  /** Query string parameters. */
  query?: Record<string, string>
): Promise<void> {
  const response = await http.get<ReadableStream<Uint8Array>>(fillPath(path, params), {
    params: query,
    adapter: 'fetch',
    responseType: 'stream',
    timeout: 0,
    signal,
  })
  const reader = response.data.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) return
    const { events, rest } = parseEvents(buffer + decoder.decode(value, { stream: true }))
    buffer = rest
    events.forEach((data) => onData(pluginMode ? unescapeText(data) : data))
  }
}

/**
 * POSTs that only read, or only check what they are sent: they wait through an
 * outage like a GET. For searches see `postSearch`.
 */
const READS = new Set<PostPath>([
  '/core/firmware/changelog/{version}',
  '/core/firmware/details/{package}',
  '/core/firmware/license/{package}',
  '/diagnostics/firewall/query_pf_top',
  '/diagnostics/firewall/query_states',
  '/diagnostics/log/{module}/{scope}',
  '/firewall/alias_util/list/{alias}',
  '/ids/service/query_alerts',
  '/ids/settings/list_rulesets',
  '/ids/settings/search_installed_rules',
  '/ipsec/sessions/search_phase2',
  '/unbound/diagnostics/test_blocklist',
  '/tensense/settings/validate',
  '/tensense/model/validate/{module}/{controller}/{path}',
  '/tensense/model/validate/{module}/{controller}/{path}/{uuid}',
  '/tensense/auth_servers/validate',
  '/tensense/auth_servers/validate/{id}',
  '/tensense/ntp_servers/validate',
  '/tensense/ntp_servers/validate/{host}',
  '/tensense/ppps/validate',
  '/tensense/ppps/validate/{id}',
  '/tensense/ppps/validate_modem',
  '/tensense/ppps/validate_modem/{id}',
])

/**
 * Plugin endpoints whose 404 is an answer, not a missing plugin: the caller
 * handles it. `model/validate` answers 404 for a controller that is not an MVC
 * model controller (e.g. `trust/crl`).
 */
const OPTIONAL = new Set<GetPath | PostPath>([
  '/tensense/model/validate/{module}/{controller}/{path}',
  '/tensense/model/validate/{module}/{controller}/{path}/{uuid}',
])

/**
 * POSTs a JSON body. Mutating endpoints answer 200 even when validation
 * fails, so callers must check `result` / `validations` in the response.
 */
export async function postJson(
  path: PostPath,
  body: unknown = {},
  params?: PathParams,
  options?: RequestOptions
): Promise<unknown> {
  // Undefined, not false, for the rest: false would keep its failure from
  // starting an outage, and send it during one.
  const retry = options?.retry ?? (READS.has(path) || undefined)
  const optional = options?.optional ?? OPTIONAL.has(path)
  const response = await http.post<unknown>(fillPath(path, params), body, {
    ...options,
    retry,
    optional,
  })
  return response.data
}

/** Bootgrid's search parameters. */
export interface SearchParams {
  current?: number
  /**
   * Leave it out to get every row. Don't send bootgrid's -1 for that:
   * `syslog/service/stats` then drops the last row (upstream bug).
   */
  rowCount?: number
  searchPhrase?: string
  sort?: Record<string, 'asc' | 'desc'>
}

/**
 * The page a data table shows, as `v-data-table-server`'s `update:options`
 * gives it: `page` counts from 1, `sortBy[0].key` is a column's key (the
 * firewall's field name).
 */
export interface TableOptions {
  page: number
  itemsPerPage: number
  sortBy: readonly { key: string; order?: boolean | 'asc' | 'desc' }[]
  search?: string
}

/** A data table's options as the body of an OPNsense search request. */
export function toSearchParams(options: TableOptions): SearchParams {
  const [sort] = options.sortBy
  const phrase = options.search?.trim()
  return {
    current: options.page,
    // Vuetify's "All" is -1: leave the count out instead (see `SearchParams`).
    ...(options.itemsPerPage > 0 ? { rowCount: options.itemsPerPage } : {}),
    ...(sort ? { sort: { [sort.key]: sort.order === 'desc' ? 'desc' : 'asc' } } : {}),
    ...(phrase ? { searchPhrase: phrase } : {}),
  }
}

/**
 * Searches with POST: some search endpoints accept nothing else, and many
 * ignore search parameters in a query string. Asks for every row by default.
 * A search only reads, so it waits through an outage like a GET.
 */
export function postSearch(
  path: PostPath,
  search: SearchParams = {},
  options?: RequestOptions
): Promise<unknown> {
  return postJson(path, search, undefined, { retry: true, ...options })
}

export interface FileResponse {
  blob: Blob
  /** Response headers, empty if missing. */
  contentType: string
  disposition: string
}

/** Fetches a file. The body can still be something else: see `downloadFile`. */
export function getFile(
  path: GetPath,
  params?: PathParams,
  options?: ReadOptions
): Promise<FileResponse> {
  return fileResponse(http.get<Blob>(fillPath(path, params), { ...options, responseType: 'blob' }))
}

/** `getFile` for an endpoint that takes its options in a POST. */
export function postFile(
  path: PostPath,
  body: unknown,
  options?: RequestOptions
): Promise<FileResponse> {
  return fileResponse(http.post<Blob>(fillPath(path), body, { ...options, responseType: 'blob' }))
}

async function fileResponse(
  request: Promise<{ data: Blob; headers: Record<string, unknown> }>
): Promise<FileResponse> {
  try {
    const { data, headers } = await request
    return {
      blob: data,
      contentType: String(headers['content-type'] ?? ''),
      disposition: String(headers['content-disposition'] ?? ''),
    }
  } catch (error) {
    await unpackErrorBody(error)
    throw error
  }
}

/** An error's body arrives as a blob too. Parses it, so `failure` can read it. */
async function unpackErrorBody(error: unknown) {
  if (!isAxiosError<unknown>(error) || !(error.response?.data instanceof Blob)) return
  try {
    error.response.data = JSON.parse(await error.response.data.text()) as unknown
  } catch {
    // Not JSON, so there is no message in it.
  }
}
