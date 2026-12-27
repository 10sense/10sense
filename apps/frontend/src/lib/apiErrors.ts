import { AxiosError, isAxiosError } from 'axios'
import { ZodError } from 'zod'
import { msg, text, type Message } from '@shared/i18n/message'
import type { OutageCause } from './bus'
import { pluginMode } from './mode'

/**
 * Why a call failed, as a complete sentence: the 403 privilege problem, an
 * answer that is not as expected, a request that got no answer, else the error that
 * the firewall answered with.
 */
export function cause(error: unknown): Message {
  if (error instanceof ZodError) {
    logIssues(error)
    return msg('errors.cause.unexpected')
  }
  if (isDenied(error)) return deniedCause()
  // Thrown by our own code, for an answer that tells of no error of its own.
  if (!isAxiosError(error)) return msg('errors.cause.unexpected')
  if (!error.response || transportFailure(error)) {
    const { tooSlow, resent, timedOut } = error.config ?? {}
    // The answer was coming in when the time was up (./apiOutage).
    if (tooSlow) return msg('errors.cause.too_slow')
    // Sent again after a check that the firewall answered, or after a timeout.
    return msg(resent || timedOut ? 'errors.cause.no_answer' : 'errors.cause.unreachable')
  }
  return msg('errors.cause.failed', { status: error.response.status })
}

/** The sentence for a refusal. In plugin mode there is no API key: the privilege is the signed-in user's. */
const deniedCause = (): Message =>
  msg(pluginMode ? 'errors.cause.forbidden_user' : 'errors.cause.forbidden')

/**
 * The firewall refused the request with a 403: the user or API key lacks the
 * privilege. In plugin mode ./api turns a refused session request into the same
 * 403, and sends one whose CSRF token no longer matched again first.
 */
export function isDenied(error: unknown): boolean {
  return isAxiosError(error) && error.response?.status === 403
}

/**
 * The firewall answered 404: the endpoint does not exist there. The one place
 * that tests for it; a store handles it only for an endpoint that may be
 * missing (see `OPTIONAL` in ./api), the app shell for the os-10sense plugin.
 */
export function isNotFound(error: unknown): boolean {
  return isAxiosError(error) && error.response?.status === 404
}

/**
 * The multi-admin proxy got no answer from the firewall (apps/multiadmin,
 * routes/proxy.ts). The request may still have reached it.
 */
export function isProxyNoAnswer(error: unknown): boolean {
  if (!isAxiosError<unknown>(error)) return false
  const data = error.response?.data
  return (
    !!data && typeof data === 'object' && 'code' in data && data.code === 'firewall_unreachable'
  )
}

/** Statuses with which a proxy or the web server answers for the firewall's API. */
const GATEWAY_STATUSES = [502, 503, 504]

/** Whether a proxy or the web server answered, not the firewall's API. */
export const isGatewayStatus = (status?: number) =>
  status !== undefined && GATEWAY_STATUSES.includes(status)

/**
 * Why a request failed on the way to the firewall, or null when the firewall
 * answered (with any status) or the request was cancelled, by its caller or by
 * the browser. A timeout counts:
 * callers that expect a slow answer leave it to their own handling (see
 * ./apiOutage).
 */
export function transportFailure(error: unknown): OutageCause | null {
  if (!isAxiosError<unknown>(error) || error.code === AxiosError.ERR_CANCELED) return null
  const { response } = error
  if (response) {
    return isGatewayStatus(response.status) || isProxyNoAnswer(error) ? 'gateway' : null
  }
  // Not ECONNABORTED: with the client's `clarifyTimeoutError` that is a request
  // the browser aborted, when the page is left.
  if (error.code === AxiosError.ETIMEDOUT) return 'timeout'
  if (error.code !== AxiosError.ERR_NETWORK) return null
  return typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'unreachable'
}

/**
 * What a failed request says of the firewall: that it answers (true), that it
 * does not (false), or nothing (null).
 *
 * A request that failed on the way after a check found the firewall up, or for
 * which the connection was too slow, is its own failure (see ./apiOutage). A
 * second timeout says nothing: the firewall is being checked once more. A
 * firewall that is away shows as an outage.
 */
export function firewallAnswers(error: unknown): boolean | null {
  if (transportFailure(error) === null) return true
  const { resent, tooSlow, timedOut } = (isAxiosError(error) && error.config) || {}
  if (resent || tooSlow) return true
  return timedOut ? null : false
}

/**
 * The request was given up before an answer came: cancelled by its caller, or
 * aborted by the browser when the page is left. It tells nothing of the firewall.
 */
export function isAborted(error: unknown): boolean {
  return (
    isAxiosError(error) &&
    (error.code === AxiosError.ERR_CANCELED || error.code === AxiosError.ECONNABORTED)
  )
}

/** Logs where the answer is not as expected, but no values: they can be secret. */
function logIssues({ issues }: ZodError) {
  const paths = issues.map(({ path }) => path.join('.') || '(root)')
  console.error('Unexpected answer from the firewall at:', paths)
}

/**
 * One line of upstream's "Item in use by" refusal of a safe delete
 * (ApiMutableModelControllerBase::checkAndThrowValueInUse): `%s - %s {%s}`,
 * module, description and config reference, e.g.
 * `DHCRelay -  {DHCRelay.relays.<uuid>}`. Matched by shape, not by its
 * title, which is translated.
 */
const IN_USE_LINE = /^\S+ - .* \{[\w.-]+\}$/

/** Whether the firewall refused a delete because something references the item. */
function isInUse(message: string): boolean {
  const lines = message
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
  return lines.length > 0 && lines.every((line) => IN_USE_LINE.test(line))
}

/**
 * Message for a failed API call: `what` is the operation's own sentence
 * ("Could not load the routes."), followed by the cause. A UserException
 * carries the firewall's own message, shown verbatim instead, except the
 * safe-delete refusal: its config references mean nothing to a reader, so it
 * becomes `what` and "something still uses it". A 403 always says the privilege
 * is missing.
 */
export function failure(error: unknown, what: Message): Message[] {
  const data: unknown = isAxiosError(error) ? error.response?.data : undefined
  if (!isDenied(error) && data && typeof data === 'object' && 'errorMessage' in data) {
    const message = String(data.errorMessage)
    return isInUse(message) ? [what, msg('errors.cause.in_use')] : [text(message)]
  }
  return [what, cause(error)]
}
